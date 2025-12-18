import os
import asyncio
from dotenv import load_dotenv
from binance_sdk_derivatives_trading_usds_futures.derivatives_trading_usds_futures import DerivativesTradingUsdsFutures
from binance_common.configuration import ConfigurationRestAPI

async def debug_klines():
    load_dotenv()
    api_key = os.getenv("BINANCE_API_KEY_TESTNET")
    base_url = "https://demo-fapi.binance.com"
    
    client = DerivativesTradingUsdsFutures(
        config_rest_api=ConfigurationRestAPI(api_key=api_key, base_path=base_url)
    ).rest_api
    
    print(f"Fetching klines for BTCUSDT...")
    try:
        response = await asyncio.to_thread(
            client.kline_candlestick_data, 
            symbol="BTCUSDT", 
            interval="5m", 
            limit=1
        )
        data = response.data()
        if data:
            k = data[0]
            print(f"Kline data (type {type(k)}): {k}")
            if hasattr(k, 'to_dict'):
                print(f"As dict: {k.to_dict()}")
            elif isinstance(k, list):
                print(f"Length: {len(k)}")
                for i, val in enumerate(k):
                    print(f"  [{i}]: {val}")
        else:
            print("No data returned")
                
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(debug_klines())
