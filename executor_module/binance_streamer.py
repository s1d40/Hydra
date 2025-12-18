import asyncio
import json
from typing import Dict, List, Callable
from binance_sdk_derivatives_trading_usds_futures.derivatives_trading_usds_futures import DerivativesTradingUsdsFutures
from binance_common.configuration import ConfigurationRestAPI
from binance_common.websocket import WebSocketStreamBase

class BinanceStreamManager:
    def __init__(self, testnet: bool = True):
        self.base_url = "wss://fstream.binance.com" if not testnet else "wss://demo-fapi.binance.com"
        self.websocket_base = WebSocketStreamBase(url=self.base_url)
        self.client = DerivativesTradingUsdsFutures(
            config_websocket_stream=self.websocket_base
        ).websocket_streams
        self.subscriptions: Dict[str, asyncio.Task] = {}
        self.callbacks: Dict[str, List[Callable]] = {}

    async def subscribe_klines(self, symbol: str, interval: str, callback: Callable):
        """Subscribes to kline stream for a symbol and interval."""
        stream_name = f"{symbol.lower()}@kline_{interval}"
        if stream_name not in self.callbacks:
            self.callbacks[stream_name] = []
        self.callbacks[stream_name].append(callback)

        if stream_name not in self.subscriptions:
            task = asyncio.create_task(self._run_stream(symbol, interval))
            self.subscriptions[stream_name] = task

    async def _run_stream(self, symbol: str, interval: str):
        stream_name = f"{symbol.lower()}@kline_{interval}"
        try:
            # Note: The SDK's kline_candlestick_streams might have a specific usage pattern.
            # Based on the OpenAPI generated code, it returns a RequestStream.
            handle = await self.client.kline_candlestick_streams(symbol=symbol, interval=interval)
            
            async for message in handle:
                # The message is likely a model instance.
                # We need to extract the kline data and notify callbacks.
                data = message.data()
                # ContinuousContractKlineCandlestickStreamsResponse format:
                # { "e": "continuousKline", "E": ..., "ps": "BTCUSDT", "ct": "PERPETUAL", "k": { ... } }
                # Standard Kline format:
                # { "e": "kline", "E": ..., "s": "BTCUSDT", "k": { "t": ..., "o": ..., "h": ..., "l": ..., "c": ..., "v": ..., "x": ... } }
                
                k = data.k
                candle = {
                    'time': int(k.t / 1000),
                    'open': float(k.o),
                    'high': float(k.h),
                    'low': float(k.l),
                    'close': float(k.c),
                    'volume': float(k.v),
                    'is_final': k.x
                }
                
                for cb in self.callbacks.get(stream_name, []):
                    if asyncio.iscoroutinefunction(cb):
                        await cb(candle)
                    else:
                        cb(candle)
        except Exception as e:
            print(f"Error in stream {stream_name}: {e}")
        finally:
            if stream_name in self.subscriptions:
                del self.subscriptions[stream_name]

    async def stop(self):
        for task in self.subscriptions.values():
            task.cancel()
        await self.websocket_base.close()
