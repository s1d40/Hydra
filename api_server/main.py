import os
import sys
import pandas as pd
import asyncio
import subprocess
import re
import json
import logging
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.websockets import WebSocketState
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import Response
from dotenv import load_dotenv
from pydantic import BaseModel
from typing import Optional, Dict, Set, Any
from contextlib import asynccontextmanager

# Add parent directory to Python path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from data_access.data_reader import FreqtradeDataReader
from executor_module.binance_executor import BinanceExecutor
from data_access.journal_manager import JournalManager

from binance_sdk_derivatives_trading_usds_futures.derivatives_trading_usds_futures import DerivativesTradingUsdsFutures
from binance_common.configuration import ConfigurationWebSocketStreams

# Load environment variables
load_dotenv()

# --- Global State ---
bot_process = None
DB_PATH = "user_data/tradesv3.dryrun.sqlite"
reader = FreqtradeDataReader(db_path=DB_PATH)
journal = JournalManager()
exchange_info_cache = None

# --- WebSocket Manager for Broadcasting ---
class BinanceWSManager:
    def __init__(self, testnet: bool = True):
        # Use standard Binance Future stream endpoints
        url = "wss://fstream.binance.com/stream" if not testnet else "wss://stream.binancefuture.com/stream"
        self.config = ConfigurationWebSocketStreams(stream_url=url)
        self.ws_client = None
        self.ohlcv_subscribers: Dict[str, Set[WebSocket]] = {}
        self.order_book_subscribers: Dict[str, Set[WebSocket]] = {}
        self.active_streams: Set[str] = set()
        self.lock = asyncio.Lock()

    async def start(self):
        if self.ws_client is None:
            try:
                self.ws_client = DerivativesTradingUsdsFutures(config_ws_streams=self.config).websocket_streams
                await self.ws_client.create_connection()
                if not self.ws_client.connections:
                    print("Failed to establish Binance WebSocket connection (connections list empty).")
                else:
                    print(f"Binance WebSocket Manager started. Connected to: {self.config.stream_url}")
                    # Removed problematic generic message listener
            except Exception as e:
                print(f"Failed to start Binance WS Client: {e}")

    def _on_generic_message(self, msg: Any):
        # Generic listener removed from start() to avoid SDK parameter errors
        pass

    def _get_val(self, obj: Any, key: str, default: Any = None):
        """Helper to get value from either a dict or a SDK model."""
        if obj is None: return default
        
        # 1. Handle Combined Stream Wrapper: {"stream": "...", "data": {...}}
        if isinstance(obj, dict) and 'data' in obj and 'stream' in obj:
            obj = obj['data']
        
        # 2. Handle SDK wrapper objects (like ApiResponse)
        try:
            if hasattr(obj, 'data') and callable(obj.data):
                data_val = obj.data()
                if data_val is not None:
                    obj = data_val
        except: pass

        # 3. Handle generated models with actual_instance
        if hasattr(obj, 'actual_instance'):
            obj = obj.actual_instance

        # Attribute mapping
        mapping = {'b': 'bids', 'a': 'asks', 'k': 'kline', 't': 't', 'o': 'o', 'h': 'h', 'l': 'l', 'c': 'c', 'v': 'v', 'x': 'x'}

        # 4. Handle Dictionaries
        if isinstance(obj, dict):
            val = obj.get(key)
            if val is not None: return val
            alt_key = mapping.get(key)
            if alt_key and alt_key in obj: return obj[alt_key]
            # Some SDKs use full names
            full_names = {'b': 'bids', 'a': 'asks', 'k': 'kline'}
            full_key = full_names.get(key)
            if full_key and full_key in obj: return obj[full_key]
            return default
        
        # 5. Handle Objects/Models
        val = getattr(obj, key, None)
        if val is not None: return val
        
        alt_key = mapping.get(key)
        if alt_key:
            val = getattr(obj, alt_key, None)
            if val is not None: return val
            
        return default

    async def subscribe_ohlcv(self, pair: str, timeframe: str, websocket: WebSocket):
        stream_name = f"{pair.lower().replace('-', '')}@kline_{timeframe}"
        async with self.lock:
            if stream_name not in self.ohlcv_subscribers:
                self.ohlcv_subscribers[stream_name] = set()
            self.ohlcv_subscribers[stream_name].add(websocket)
            
            if stream_name not in self.active_streams:
                if self.ws_client and self.ws_client.connections:
                    try:
                        await self.ws_client.subscribe(streams=[stream_name])
                        # Register callback with required stream argument
                        self.ws_client.on("message", lambda msg: asyncio.create_task(self._broadcast_ohlcv(stream_name, msg)), stream=stream_name)
                        self.active_streams.add(stream_name)
                        print(f"Subscribed to Binance OHLCV: {stream_name}")
                    except Exception as e:
                        print(f"Failed to subscribe to {stream_name}: {e}")
                else:
                    print(f"Cannot subscribe to {stream_name}: WS connection not ready.")

    async def _broadcast_ohlcv(self, stream_name: str, msg: Any):
        try:
            k = self._get_val(msg, 'k')
            if k is None:
                return

            candle = {
                'time': int(self._get_val(k, 't', 0) / 1000),
                'open': float(self._get_val(k, 'o', 0)),
                'high': float(self._get_val(k, 'h', 0)),
                'low': float(self._get_val(k, 'l', 0)),
                'close': float(self._get_val(k, 'c', 0))
            }
            is_final = self._get_val(k, 'x', False)
            msg_type = "new" if is_final else "update"
            payload = {"type": msg_type, "data": candle}
            
            async with self.lock:
                subs = list(self.ohlcv_subscribers.get(stream_name, []))
            
            for ws in subs:
                try:
                    if ws.client_state == WebSocketState.CONNECTED:
                        await ws.send_json(payload)
                except Exception:
                    await self.unsubscribe_ohlcv(stream_name, ws)
        except Exception as e:
            print(f"Broadcasting error (OHLCV) for {stream_name}: {e}")

    async def unsubscribe_ohlcv(self, stream_name: str, websocket: WebSocket):
        async with self.lock:
            if stream_name in self.ohlcv_subscribers:
                self.ohlcv_subscribers[stream_name].discard(websocket)
                if not self.ohlcv_subscribers[stream_name]:
                    del self.ohlcv_subscribers[stream_name]
                    if stream_name in self.active_streams:
                        try:
                            if self.ws_client and self.ws_client.connections:
                                await self.ws_client.unsubscribe(streams=[stream_name])
                            self.active_streams.discard(stream_name)
                        except Exception: pass

    async def subscribe_order_book(self, pair: str, websocket: WebSocket):
        stream_name = f"{pair.lower().replace('-', '')}@depth20"
        async with self.lock:
            if stream_name not in self.order_book_subscribers:
                self.order_book_subscribers[stream_name] = set()
            self.order_book_subscribers[stream_name].add(websocket)
            
            if stream_name not in self.active_streams:
                if self.ws_client and self.ws_client.connections:
                    try:
                        await self.ws_client.subscribe(streams=[stream_name])
                        self.ws_client.on("message", lambda msg: asyncio.create_task(self._broadcast_order_book(stream_name, msg)), stream=stream_name)
                        self.active_streams.add(stream_name)
                        print(f"Subscribed to Binance Order Book: {stream_name}")
                    except Exception as e:
                        print(f"Failed to subscribe to {stream_name}: {e}")
                else:
                    print(f"Cannot subscribe to {stream_name}: WS connection not ready.")

    async def _broadcast_order_book(self, stream_name: str, msg: Any):
        try:
            bids = self._get_val(msg, 'b', [])
            asks = self._get_val(msg, 'a', [])
            
            # If still empty, try full names directly
            if not bids and not asks:
                bids = self._get_val(msg, 'bids', [])
                asks = self._get_val(msg, 'asks', [])

            formatted_bids = []
            for b in bids:
                try:
                    p, q = None, None
                    if isinstance(b, (list, tuple)) and len(b) >= 2:
                        p, q = b[0], b[1]
                    else:
                        p = getattr(b, 'price', getattr(b, 'p', None))
                        q = getattr(b, 'qty', getattr(b, 'q', getattr(b, 'quantity', None)))
                        if p is None and isinstance(b, dict):
                             p = b.get('price') or b.get('p')
                             q = b.get('qty') or b.get('q') or b.get('quantity')

                    if p is not None and q is not None:
                        formatted_bids.append([float(p), float(q)])
                except: pass

            formatted_asks = []
            for a in asks:
                try:
                    p, q = None, None
                    if isinstance(a, (list, tuple)) and len(a) >= 2:
                        p, q = a[0], a[1]
                    else:
                        p = getattr(a, 'price', getattr(a, 'p', None))
                        q = getattr(a, 'qty', getattr(a, 'q', getattr(a, 'quantity', None)))
                        if p is None and isinstance(a, dict):
                             p = a.get('price') or a.get('p')
                             q = a.get('qty') or a.get('q') or a.get('quantity')

                    if p is not None and q is not None:
                        formatted_asks.append([float(p), float(q)])
                except: pass

            payload = {"bids": formatted_bids, "asks": formatted_asks}
            
            async with self.lock:
                subs = list(self.order_book_subscribers.get(stream_name, []))
            
            for ws in subs:
                try:
                    if ws.client_state == WebSocketState.CONNECTED:
                        await ws.send_json(payload)
                except Exception:
                    await self.unsubscribe_order_book(stream_name, ws)
        except Exception as e:
            print(f"Broadcasting error (Order Book) for {stream_name}: {e}")

    async def unsubscribe_order_book(self, stream_name: str, websocket: WebSocket):
        async with self.lock:
            if stream_name in self.order_book_subscribers:
                self.order_book_subscribers[stream_name].discard(websocket)
                if not self.order_book_subscribers[stream_name]:
                    del self.order_book_subscribers[stream_name]
                    if stream_name in self.active_streams:
                        try:
                            if self.ws_client and self.ws_client.connections:
                                await self.ws_client.unsubscribe(streams=[stream_name])
                            self.active_streams.discard(stream_name)
                        except Exception: pass

    async def stop(self):
        if self.ws_client:
            await self.ws_client.close_connection()
            self.ws_client = None

binance_ws_manager = BinanceWSManager(testnet=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await binance_ws_manager.start()
    
    # Pre-fetch exchange info
    global exchange_info_cache
    if binance_executor:
        try:
            exchange_info_cache = await binance_executor.get_exchange_info()
            print(f"Exchange info cached. {len(exchange_info_cache.get('symbols', []))} symbols discovered.")
        except Exception as e:
            print(f"Failed to cache exchange info: {e}")
            
    yield
    # Shutdown
    print("Shutting down Hydra API Server...")
    global bot_process
    if bot_process and bot_process.poll() is None:
        print(f"Terminating bot process (PID: {bot_process.pid})...")
        bot_process.terminate()
        try:
            bot_process.wait(timeout=3)
        except subprocess.TimeoutExpired:
            print("Bot process didn't stop, killing it...")
            bot_process.kill()
    
    try:
        # Give WS manager a short timeout to close cleanly
        await asyncio.wait_for(binance_ws_manager.stop(), timeout=5)
    except asyncio.TimeoutExpired:
        print("Binance WS stop timed out, forcing shutdown.")
    except Exception as e:
        print(f"Error during WS stop: {e}")
    print("Shutdown complete.")

# --- FastAPI App Initialization ---
app = FastAPI(
    title="Hydra Project Unified API",
    description="Unified API for Freqtrade bot management, Binance execution, and data visualization.",
    version="2.3.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Binance Executor Initialization ---
BINANCE_API_KEY_TESTNET = os.getenv("BINANCE_API_KEY_TESTNET")
PRIVATE_KEY_PATH = "test-prv-key.pem"

binance_executor = None
try:
    binance_executor = BinanceExecutor(
        api_key=BINANCE_API_KEY_TESTNET or "public",
        private_key_path=PRIVATE_KEY_PATH if os.path.exists(PRIVATE_KEY_PATH) else None,
        testnet=True,
        market_type='future'
    )
    print("BinanceExecutor successfully initialized.")
except Exception as e:
    print(f"Error initializing BinanceExecutor: {e}")

# --- Helper Functions ---
def transform_klines_to_ohlcv(klines) -> list:
    if not klines: return []
    transformed = []
    for k in klines:
        # Index 5: total volume, Index 9: taker buy volume
        try:
            total_vol = float(k[5])
            taker_buy_vol = float(k[9])
            taker_sell_vol = total_vol - taker_buy_vol
            delta = taker_buy_vol - taker_sell_vol
        except (IndexError, ValueError, TypeError):
            delta = 0.0
            
        transformed.append({
            'time': int(k[0] / 1000),
            'open': float(k[1]),
            'high': float(k[2]),
            'low': float(k[3]),
            'close': float(k[4]),
            'volume': float(k[5]),
            'delta': delta
        })
    return transformed

def klines_to_df(klines) -> pd.DataFrame:
    data = transform_klines_to_ohlcv(klines)
    if not data: return pd.DataFrame()
    return pd.DataFrame(data)

# --- Pydantic Models ---
class MarketBuyOrderMeta(BaseModel):
    setup: str
    conviction: str
    r_multiple: Optional[float] = None

class MarketBuyOrderRequest(BaseModel):
    symbol: str
    quote_order_qty: float
    meta: Optional[MarketBuyOrderMeta] = None

# --- API Endpoints ---

@app.get("/")
def read_root():
    return {"message": "Welcome to the Unified Hydra Project API"}

@app.get("/api/v1/exchange/symbols")
async def get_exchange_symbols():
    """Returns a list of all available symbols on the exchange."""
    global exchange_info_cache
    if not exchange_info_cache:
        if binance_executor:
            exchange_info_cache = await binance_executor.get_exchange_info()
        else:
            return {"symbols": []}
    
    symbols = [s['symbol'] for s in exchange_info_cache.get('symbols', []) if s['status'] == 'TRADING']
    return {"symbols": symbols}

@app.post("/api/v1/bot/start")
def start_bot():
    global bot_process
    if bot_process is not None and bot_process.poll() is None:
        return {"status": "error", "message": "Bot is already running."}
    try:
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
        log_file = open(os.path.join(project_root, "freqtrade_backend.log"), "a")
        bot_process = subprocess.Popen(
            ["freqtrade", "trade", "--dry-run", "--config", "user_data/config.json"],
            cwd=project_root, stdout=log_file, stderr=subprocess.STDOUT
        )
        return {"status": "success", "message": "Bot started.", "pid": bot_process.pid}
    except Exception as e: return {"status": "error", "message": str(e)}

@app.post("/api/v1/bot/stop")
def stop_bot():
    global bot_process
    if bot_process is None: return {"status": "error", "message": "Bot is not running."}
    try:
        bot_process.terminate()
        bot_process.wait(timeout=5)
        bot_process = None
        return {"status": "success", "message": "Bot stopped."}
    except Exception as e: return {"status": "error", "message": str(e)}

@app.get("/api/v1/bot/status")
def get_bot_status():
    global bot_process
    if bot_process is None or bot_process.poll() is not None: return {"status": "stopped"}
    return {"status": "running", "pid": bot_process.pid}

@app.get("/api/v1/bot/whitelist")
def get_whitelist():
    whitelist = []
    try:
        log_path = "freqtrade_backend.log"
        if os.path.exists(log_path):
            with open(log_path, "r") as f:
                f.seek(0, os.SEEK_END)
                buffer_size = 10000
                f.seek(max(0, f.tell() - buffer_size))
                lines = f.readlines()
                for line in reversed(lines):
                    match = re.search(r"Whitelist with \d+ pairs: \[(.*)\]", line)
                    if match:
                        pairs_str = match.group(1)
                        whitelist = [p.strip().strip("'" ).strip('"') for p in pairs_str.split(',')]
                        break
    except Exception as e: print(f"Error parsing whitelist: {e}")
    return {"whitelist": whitelist}

@app.get("/api/signals")
def get_open_signals():
    if not os.path.exists(DB_PATH): return []
    try:
        open_trades_df = reader.get_open_trades()
        if open_trades_df.empty: return []
        json_output = open_trades_df.to_json(orient="records", date_format="iso")
        return Response(content=json_output, media_type="application/json")
    except Exception as e: raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/binance/account_info")
async def get_binance_account_info():
    if not binance_executor: raise HTTPException(status_code=503, detail="Executor not ready")
    return await binance_executor.get_account_info()

@app.get("/api/binance/daily_pnl")
async def get_binance_daily_pnl():
    if not binance_executor: raise HTTPException(status_code=503, detail="Executor not ready")
    pnl = await binance_executor.get_daily_pnl()
    return {"daily_pnl": pnl}

@app.post("/api/binance/market_buy_order")
async def place_market_buy_order(request: MarketBuyOrderRequest):
    if not binance_executor: raise HTTPException(status_code=503, detail="Executor not ready")
    daily_pnl = await binance_executor.get_daily_pnl()
    if daily_pnl <= -500.0: raise HTTPException(status_code=403, detail="CIRCUIT BREAKER ACTIVE")
    try:
        order_result = await binance_executor.create_market_buy_order(request.symbol, request.quote_order_qty)
        order_id = str(order_result.get('orderId', 'unknown'))
        avg_price = float(order_result.get('avgPrice', 0)) or float(order_result.get('price', 0))
        executed_qty = float(order_result.get('executedQty', 0))
        if request.meta:
            journal.add_entry(
                symbol=request.symbol, order_id=order_id, side='BUY',
                amount=executed_qty, price=avg_price,
                setup_tag=request.meta.setup, conviction=request.meta.conviction,
                r_multiple=request.meta.r_multiple or 0,
                meta={"request_quote_qty": request.quote_order_qty}
            )
        return {"message": "Order placed successfully", "order_details": order_result}
    except Exception as e: raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/binance/open_orders")
async def get_binance_open_orders(symbol: Optional[str] = Query(None)):
    if not binance_executor: raise HTTPException(status_code=503, detail="Executor not ready")
    return await binance_executor.get_open_orders(symbol=symbol)

@app.get("/api/journal")
async def get_journal_entries(limit: int = 100):
    return journal.get_entries(limit=limit)

@app.get("/api/v1/ohlcv/{pair}/{timeframe}")
async def get_ohlcv(pair: str, timeframe: str = '5m', limit: int = 1000, start_time: Optional[int] = None, end_time: Optional[int] = None):
    if not binance_executor: return []
    klines = await binance_executor.get_klines(pair, timeframe, limit, start_time, end_time)
    return transform_klines_to_ohlcv(klines)

@app.get("/api/v1/volume_profile/{pair}/{timeframe}")
async def get_volume_profile(pair: str, timeframe: str = '5m', limit: int = 1000, bins: int = 50):
    if not binance_executor: return []
    klines = await binance_executor.get_klines(pair, timeframe, limit)
    df = klines_to_df(klines)
    if df.empty: return []
    return reader.get_volume_profile(df, bins=bins)

@app.get("/api/v1/cvd/{pair}/{timeframe}")
async def get_cvd(pair: str, timeframe: str = '5m', limit: int = 1000):
    """Calculates CVD history using taker volume from klines."""
    if not binance_executor: return []
    klines = await binance_executor.get_klines(pair, timeframe, limit)
    ohlcv = transform_klines_to_ohlcv(klines)
    
    cvd_data = []
    current_cvd = 0.0
    for bar in ohlcv:
        current_cvd += bar.get('delta', 0.0)
        cvd_data.append({
            'time': bar['time'],
            'cvd': current_cvd
        })
    return cvd_data

@app.get("/api/v1/smc/{pair}/{timeframe}")
async def get_smc(pair: str, timeframe: str = '5m', limit: int = 1000):
    if not binance_executor: return {"fvgs": [], "liquidity_pools": []}
    klines = await binance_executor.get_klines(pair, timeframe, limit)
    df = klines_to_df(klines)
    if df.empty: return {"fvgs": [], "liquidity_pools": []}
    return reader.get_smc_data(df)

# --- WebSockets (Broadcasting via BinanceWSManager) ---

@app.websocket("/ws/ohlcv/{pair}/{timeframe}")
async def websocket_ohlcv_feed(websocket: WebSocket, pair: str, timeframe: str):
    await websocket.accept()
    stream_name = f"{pair.lower().replace('-', '')}@kline_{timeframe}"
    await binance_ws_manager.subscribe_ohlcv(pair, timeframe, websocket)
    try:
        while True:
            # Keep connection alive and wait for client to close
            await websocket.receive_text()
    except (WebSocketDisconnect, RuntimeError): pass
    finally:
        await binance_ws_manager.unsubscribe_ohlcv(stream_name, websocket)
        print(f"OHLCV WebSocket client disconnected for {pair}")

@app.websocket("/ws/order_book/{pair}")
async def websocket_order_book_feed(websocket: WebSocket, pair: str):
    await websocket.accept()
    stream_name = f"{pair.lower().replace('-', '')}@depth20"
    await binance_ws_manager.subscribe_order_book(pair, websocket)
    try:
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, RuntimeError): pass
    finally:
        await binance_ws_manager.unsubscribe_order_book(stream_name, websocket)
        print(f"Order book WebSocket client disconnected for {pair}")

@app.websocket("/ws/logs")
async def websocket_logs(websocket: WebSocket):
    await websocket.accept()
    log_file_path = "freqtrade_backend.log"
    if not os.path.exists(log_file_path):
        with open(log_file_path, "w") as f: f.write("Log file created.\n")
    try:
        with open(log_file_path, "r") as f:
            f.seek(0, os.SEEK_END)
            # Send last 50 lines first
            file_size = f.tell()
            f.seek(max(0, file_size - 5000)) # Approximation
            lines = f.readlines()
            for line in lines[-50:]: await websocket.send_text(line)
            while True:
                line = f.readline()
                if line: await websocket.send_text(line)
                else: await asyncio.sleep(0.5)
    except WebSocketDisconnect: pass
    except Exception as e: print(f"Log WebSocket error: {e}")
