import ccxt
import time

def test_keys():
    api_key = "hwKBMHMGcPT1yeLSJzQeYOOJJSRH4OflCNgQ236TmsrkW8qqBmu6rl4DLWc9b8SC"
    secret = "MDw54Yv4TuoRYLf8IVTj6K4IbDdFC9sjZbRrUtZHb2xkWG6YbarsxenBPiSIZGtZ"

    print("Initializing CCXT Binance Futures Testnet...")
    
    exchange = ccxt.binance({
        'apiKey': api_key,
        'secret': secret,
        'options': {
            'defaultType': 'future',
        }
    })

    # Manual override for Testnet URLs to avoid deprecated sandbox mode issues
    exchange.urls['api']['fapiPublic'] = 'https://testnet.binancefuture.com/fapi/v1'
    exchange.urls['api']['fapiPrivate'] = 'https://testnet.binancefuture.com/fapi/v1'
    
    # Alternatively, try standard set_sandbox_mode if the override above is not enough for all endpoints,
    # but based on recent errors, manual URL setting is safer.
    # exchange.set_sandbox_mode(True) 

    try:
        print("Fetching balance...")
        balance = exchange.fetch_balance()
        print("\nSUCCESS! Balance fetched:")
        
        # Print USDT balance specifically if available
        if 'USDT' in balance:
            print(f"USDT Free: {balance['USDT']['free']}")
            print(f"USDT Used: {balance['USDT']['used']}")
            print(f"USDT Total: {balance['USDT']['total']}")
        else:
            print("USDT balance not found (account might be empty or using different asset).")
            print("Raw Balance (partial):", list(balance.keys())[:5]) # Print keys just to show it worked

    except Exception as e:
        print(f"\nFAILURE. Error: {e}")

if __name__ == "__main__":
    test_keys()
