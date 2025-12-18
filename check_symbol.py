import asyncio
from executor_module.binance_executor import BinanceExecutor
import os

async def check_symbol():
    api_key = os.getenv("BINANCE_API_KEY_TESTNET", "")
    executor = BinanceExecutor(api_key=api_key, testnet=True, market_type='future')
    
    try:
        exchange_info = await executor.client.exchange_information()
        symbols = [s['symbol'] for s in exchange_info['symbols']]
        
        print(f"Total symbols: {len(symbols)}")
        if "XPLUSDT" in symbols:
            print("XPLUSDT is VALID.")
        else:
            print("XPLUSDT is INVALID.")
            
            # Suggest alternatives
            suggestions = [s for s in symbols if "XPL" in s]
            print(f"Suggestions: {suggestions}")
            
    except Exception as e:
        print(f"Error: {e}")
    finally:
        await executor.client.close_connection()

if __name__ == "__main__":
    asyncio.run(check_symbol())