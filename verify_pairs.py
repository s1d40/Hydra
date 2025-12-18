import asyncio
import os
import requests

def get_binance_futures_symbols(testnet=True):
    base_url = "https://demo-fapi.binance.com" if testnet else "https://fapi.binance.com"
    try:
        url = f"{base_url}/fapi/v1/exchangeInfo"
        resp = requests.get(url)
        data = resp.json()
        return [s['symbol'] for s in data['symbols']]
    except Exception as e:
        print(f"Error fetching symbols: {e}")
        return []

def main():
    testnet_symbols = get_binance_futures_symbols(testnet=True)
    print(f"Fetched {len(testnet_symbols)} symbols from Binance Futures Testnet.")
    
    db_pairs = [
        "ADA/USDT", "ASTER/USDT", "AVAX/USDT", "BTC/USDT", "DOGE/USDT", "ENA/USDT",
        "ETH/USDT", "EUR/USDT", "FDUSD/USDT", "LINK/USDT", "PAXG/USDT", "PEPE/USDT",
        "SOL/USDT", "SUI/USDT", "TRX/USDT", "USD1/USDT", "USDC/USDT", "XPL/USDT",
        "XRP/USDT", "ZEC/USDT"
    ]
    
    print("\nVerifying pairs from database:")
    for pair in db_pairs:
        # Freqtrade format is BASE/QUOTE, Binance is BASEQUOTE
        symbol = pair.replace('/', '')
        status = "VALID" if symbol in testnet_symbols else "INVALID"
        print(f"{pair}: {status}")

if __name__ == "__main__":
    main()

