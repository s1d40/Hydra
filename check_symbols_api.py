import os
import asyncio
from dotenv import load_dotenv
from binance_sdk_derivatives_trading_usds_futures.derivatives_trading_usds_futures import DerivativesTradingUsdsFutures
from binance_common.configuration import ConfigurationRestAPI

async def discover_symbols():
    load_dotenv()
    api_key = os.getenv("BINANCE_API_KEY_TESTNET")
    base_url = "https://demo-fapi.binance.com"
    
    client = DerivativesTradingUsdsFutures(
        config_rest_api=ConfigurationRestAPI(api_key=api_key, base_path=base_url)
    ).rest_api
    
    print(f"Connecting to {base_url} to fetch exchange info...")
    try:
        response = await asyncio.to_thread(client.exchange_information)
        exchange_info = response.data()
        symbols = [s.symbol for s in exchange_info.symbols if s.status == 'TRADING']
        print(f"Discovered {len(symbols)} trading symbols.")
        print("Sample symbols:", symbols[:20])
        
        # Check specifically for problematic ones
        for check in ['EURUSDT', 'PEPEUSDT', 'USD1USDT', 'FDUSDUSDT', 'BTCUSDT']:
            if check in symbols:
                print(f"Symbol {check} is AVAILABLE")
            else:
                print(f"Symbol {check} is MISSING")
                
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(discover_symbols())
