import os
import ccxt
import asyncio
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.backends import default_backend

async def _load_private_key(path, password=None):
    """Loads a private key from a file and returns its PEM string."""
    try:
        with open(path, 'rb') as f:
            key_data = f.read()
        
        pwd_bytes = password.encode() if password else None
        
        private_key = serialization.load_pem_private_key(
            key_data,
            password=pwd_bytes,
            backend=default_backend()
        )
        
        pem = private_key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption()
        )
        return pem.decode('utf-8')
    except Exception as e:
        print(f"Error loading private key from {path}: {e}")
        # Fallback for unencrypted raw read if libraries fail or key is plain
        with open(path, 'r') as f:
            return f.read()

async def test_binance_connection(api_key: str, private_key_path: str = None, secret_key: str = None):
    """
    Tests connection to Binance US Testnet using provided credentials.
    """
    exchange = ccxt.binanceus({
        'apiKey': api_key,
        'secret': secret_key, # Will be None if using private_key_path
        'options': {
            'defaultType': 'spot', # Assuming spot for Binance US testnet, can be adjusted
        },
        'enableRateLimit': True,
    })

    # Try to use a private key if provided
    if private_key_path and os.path.exists(private_key_path):
        try:
            pem_private_key = await _load_private_key(private_key_path)
            exchange.secret = pem_private_key
            print(f"Using private key from: {private_key_path}")
        except Exception as e:
            print(f"Failed to load private key. Attempting with secret key (if provided): {e}")

    # Binance US Testnet has a specific URL if sandbox is not enough or for futures
    # For spot testnet, CCXT's sandbox might not be readily available for binanceus
    # We might need to manually set URL for testnet if a specific one exists for binanceus spot.
    # For now, let's try with default sandbox if available.
    
    # Check if sandbox mode is available for binanceus and enable it
    if 'test' in exchange.urls and 'public' in exchange.urls['test']:
        exchange.set_sandbox_mode(True)
        print(f"Binance US Testnet URL (via sandbox_mode): {exchange.urls['api']}")
    else:
        print("Binance US does not appear to have a direct 'sandbox_mode' via CCXT for spot.")
        print("Attempting connection with default endpoint. Please ensure your API key is for live or a specific testnet URL.")
        # If there's a specific Binance US Spot Testnet URL, it would need to be set here.
        # Example: exchange.urls['api'] = 'https://testnet.binance.us/api/v3' # This is hypothetical, verify official docs

    try:
        print(f"Attempting to fetch balance with API Key: {api_key[:10]}...")
        balance = await exchange.fetch_balance()
        print("Connection successful! Balance:")
        # Filter out zero balances for cleaner output
        non_zero_balance = {k: v for k, v in balance['total'].items() if v != 0}
        if non_zero_balance:
            print(non_zero_balance)
        else:
            print("No non-zero balances found.")
        return True
    except ccxt.AuthenticationError as e:
        print(f"Authentication Error: Please check your API Key, Secret Key, or Private Key and their permissions. Error: {e}")
    except ccxt.NetworkError as e:
        print(f"Network Error: Could not connect to Binance US. Check internet connection or API URL. Error: {e}")
    except ccxt.ExchangeError as e:
        print(f"Exchange Error: {e}. Ensure API key is correct for Binance US Testnet.")
    except Exception as e:
        print(f"An unexpected error occurred: {e}")
    return False

async def main():
    user_api_key = "qkZiDk3NIU4NabffXDLetv4sDPdaBjjhnAm4cvsJJZepdIbqyXQ1gyGrW5o1qNLP"
    user_private_key_path = "test-prv-key.pem"
    
    print("--- Testing connection with Private Key ---")
    success_private_key = await test_binance_connection(api_key=user_api_key, private_key_path=user_private_key_path)
    if success_private_key:
        print("Private Key connection test passed.")
    else:
        print("Private Key connection test failed.")
        print("\n--- Recommendation: Try with API Key and Secret Key for HMAC authentication ---")
        print("Please ensure you have a 'BINANCE_SECRET_KEY_TESTNET' in your .env file or provide it directly.")
        # This part requires user input or setting environment variables.
        # For a fully automated test, we would need the secret key from .env
        # For now, it's a recommendation.

if __name__ == '__main__':
    asyncio.run(main())
