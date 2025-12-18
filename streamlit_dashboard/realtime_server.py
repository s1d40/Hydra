import sys
import os
import subprocess
import re
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from dotenv import load_dotenv
import ccxt.async_support as ccxt
import pandas as pd
import numpy as np
import asyncio

# Add parent directory to Python path to allow module imports
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from data_access.data_reader import FreqtradeDataReader
from executor_module.binance_executor_new import BinanceExecutor

# --- Environment and Initialization ---
load_dotenv()
app = FastAPI(title="Hydra Backend API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Backend Service Initialization ---
exchange = ccxt.binance()
db_path = os.path.join(os.path.dirname(__file__), '..', 'user_data', 'tradesv3.dryrun.sqlite')
data_reader = FreqtradeDataReader(db_path=db_path)

# Global variable to hold the Freqtrade subprocess
bot_process = None

# --- Pydantic Models ---
class OrderPayload(BaseModel):
    pair: str
    quote_order_qty: float

# --- Helper Functions ---
def format_ohlcv_for_chart(df: pd.DataFrame) -> list:
    """Converts a pandas DataFrame with OHLCV data to the format required by Lightweight Charts."""
    if df.empty:
        return []
    df['time'] = (df['timestamp'].astype(int) / 10**9).astype(int)
    return df[['time', 'open', 'high', 'low', 'close']].to_dict(orient='records')

# --- API Endpoints ---

@app.post("/api/v1/bot/start")
def start_bot():
    """Starts the Freqtrade bot in dry-run mode."""
    global bot_process
    
    # Check if already running
    if bot_process is not None:
        if bot_process.poll() is None:
             return {"status": "error", "message": "Bot is already running."}
        else:
             # Process finished, we can restart
             bot_process = None

    try:
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
        log_file = open(os.path.join(project_root, "freqtrade_backend.log"), "a")
        
        # Start the process
        bot_process = subprocess.Popen(
            ["freqtrade", "trade", "--dry-run", "--config", "user_data/config.json"],
            cwd=project_root,
            stdout=log_file,
            stderr=subprocess.STDOUT
        )
        return {"status": "success", "message": "Bot started.", "pid": bot_process.pid}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/api/v1/bot/stop")
def stop_bot():
    """Stops the Freqtrade bot."""
    global bot_process
    if bot_process is None:
        return {"status": "error", "message": "Bot is not running."}
    
    try:
        if bot_process.poll() is None:
            bot_process.terminate()
            bot_process.wait()  # Wait for it to terminate
            bot_process = None
            return {"status": "success", "message": "Bot stopped."}
        else:
            bot_process = None
            return {"status": "success", "message": "Bot was not running (process finished)."}
    except Exception as e:
         return {"status": "error", "message": str(e)}

@app.get("/api/v1/bot/status")
def get_bot_status():
    """Checks if the bot is running."""
    global bot_process
    if bot_process is None:
        return {"status": "stopped"}
    
    if bot_process.poll() is None:
        return {"status": "running", "pid": bot_process.pid}
    else:
        # It finished or crashed
        return {"status": "stopped", "exit_code": bot_process.returncode}

@app.get("/api/v1/bot/whitelist")
def get_whitelist():
    """Parses the log file to find the latest whitelist."""
    whitelist = []
    try:
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
        log_file_path = os.path.join(project_root, "freqtrade_backend.log")
        if os.path.exists(log_file_path):
            with open(log_file_path, "r") as f:
                # Read all lines (inefficient for huge logs, but ok for now)
                lines = f.readlines()
                for line in reversed(lines):
                    match = re.search(r"Whitelist with \d+ pairs: \[(.*)\]", line)
                    if match:
                        pairs_str = match.group(1)
                        # Clean up quotes and split
                        pairs = [p.strip().strip("'" ).strip('"') for p in pairs_str.split(',')]
                        whitelist = pairs
                        break
    except Exception as e:
        print(f"Error parsing whitelist: {e}")
    return {"whitelist": whitelist}

@app.post("/api/v1/execute_order")
async def execute_order(order: OrderPayload):
    """Executes a market buy order on the exchange."""
    executor = None
    try:
        api_key = os.getenv("BINANCE_API_KEY_TESTNET")
        secret_key = os.getenv("BINANCE_SECRET_KEY_TESTNET")
        
        # Switched back to test-prv-key.pem as requested by user's new key generation plan
        private_key_file = "test-prv-key.pem" 
        private_key_password = None 
        
        # Determine authentication method
        auth_kwargs = {'api_key': api_key, 'testnet': True}
        if os.path.exists(private_key_file):
             auth_kwargs['private_key_path'] = private_key_file
             auth_kwargs['private_key_password'] = private_key_password
        elif secret_key:
             auth_kwargs['secret_key'] = secret_key
        else:
             raise Exception("API credentials (key + secret/private key) not configured.")

        executor = BinanceExecutor(**auth_kwargs)
        
        order_result = await executor.create_market_buy_order(
            pair=order.pair,
            quote_order_qty=order.quote_order_qty
        )
        return order_result
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})
    finally:
        if executor:
            await executor.close()

@app.get("/api/v1/open_signals")
async def get_open_signals():
    """Fetches all currently open trades from the Freqtrade database."""
    try:
        trades_df = data_reader.get_open_trades()
        trades_df = trades_df.replace({np.nan: None})
        return trades_df.to_dict(orient='records')
    except Exception as e:
        return {"error": str(e)}

@app.get("/api/v1/ohlcv/{pair}/{timeframe}")
async def get_ohlcv(pair: str, timeframe: str = '5m', limit: int = 1000):
    """Fetches historical OHLCV data for a given pair and timeframe."""
    try:
        symbol = pair.replace('-', '/')
        ohlcv_df = data_reader.get_ohlcv_data(symbol, timeframe, limit)
        return format_ohlcv_for_chart(ohlcv_df)
    except Exception as e:
        return {"error": str(e)}

@app.get("/api/v1/price/{pair}")
async def get_latest_price(pair: str):
    """Fetches the latest ticker information for a given trading pair."""
    try:
        symbol = pair.replace('-', '/')
        ticker = await exchange.fetch_ticker(symbol)
        return {
            "timestamp": ticker['timestamp'],
            "price": ticker['last']
        }
    except Exception as e:
        return {"error": str(e)}

@app.websocket("/ws/ohlcv/{pair}/{timeframe}")
async def websocket_ohlcv_feed(websocket: WebSocket, pair: str, timeframe: str):
    """
    WebSocket endpoint to stream real-time OHLCV data using polling.
    """
    await websocket.accept()
    symbol = pair.replace('-', '/')
    print(f"WebSocket connected for {symbol} - {timeframe}")

    # Helper to convert ccxt OHLCV to Lightweight Charts format
    def format_ccxt_ohlcv_to_lightweight_chart(ohlcv_data):
        if not ohlcv_data:
            return None
        # ccxt ohlcv format: [timestamp, open, high, low, close, volume]
        # Lightweight Charts format: { time: unix_timestamp, open, high, low, close }
        return {
            'time': int(ohlcv_data[0] / 1000), # Convert ms to seconds
            'open': ohlcv_data[1],
            'high': ohlcv_data[2],
            'low': ohlcv_data[3],
            'close': ohlcv_data[4],
        }

    last_sent_candle = None
    try: # This try-except block handles WebSocketDisconnect for the entire loop
        while True:
            try:
                # Fetch only the latest candle
                ohlcvs = await exchange.fetch_ohlcv(symbol, timeframe, limit=1)
                
                if ohlcvs and len(ohlcvs) > 0:
                    latest_ohlcv_raw = ohlcvs[-1]
                    current_candle = format_ccxt_ohlcv_to_lightweight_chart(latest_ohlcv_raw)

                    if current_candle:
                        try: # Catch send errors specifically
                            # If no candle has been sent yet, or if it's a new candle (different timestamp)
                            if last_sent_candle is None or current_candle['time'] > last_sent_candle['time']:
                                print(f"New candle for {symbol} at {current_candle['time']}")
                                await websocket.send_json({"type": "new", "data": current_candle})
                                last_sent_candle = current_candle
                            # If it's an update to the current (last) candle
                            elif last_sent_candle and current_candle['time'] == last_sent_candle['time'] and current_candle != last_sent_candle:
                                print(f"Updating candle for {symbol} at {current_candle['time']}")
                                await websocket.send_json({"type": "update", "data": current_candle})
                                last_sent_candle = current_candle
                        except (WebSocketDisconnect, RuntimeError) as e:
                            print(f"WebSocket send error for {symbol} - {timeframe}: {repr(e)}. Breaking loop.")
                            break # Break the while True loop on send error
                
                await asyncio.sleep(1) # Poll every 1 second
            except asyncio.CancelledError:
                print("WebSocket task cancelled.")
                break
            except Exception as e:
                print(f"Error fetching OHLCV for {symbol}: {repr(e)}")
                # Don't break, just log and retry after a delay
                await asyncio.sleep(5) 
                
    except WebSocketDisconnect:
        print(f"WebSocket disconnected for {symbol} - {timeframe}. Stopping polling.")
    except Exception as e:
        print(f"WebSocket error for {symbol} - {timeframe}: {repr(e)}")
    finally:
        pass

@app.websocket("/ws/logs")
async def websocket_logs(websocket: WebSocket):
    """
    WebSocket endpoint to stream the freqtrade_backend.log file.
    """
    await websocket.accept()
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    log_file_path = os.path.join(project_root, "freqtrade_backend.log")
    
    # Ensure file exists
    if not os.path.exists(log_file_path):
        with open(log_file_path, "w") as f:
            f.write("Log file created.\n")

    try:
        with open(log_file_path, "r") as f:
            # Send last 50 lines first
            lines = f.readlines()
            for line in lines[-50:]:
                await websocket.send_text(line)
            
            # Tail the file
            while True:
                line = f.readline()
                if line:
                    await websocket.send_text(line)
                else:
                    await asyncio.sleep(0.1)
    except WebSocketDisconnect:
        print("Log WebSocket disconnected")
    except Exception as e:
        print(f"Log WebSocket error: {e}")

@app.on_event("shutdown")
async def shutdown_event():
    await exchange.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)