import os
from dotenv import load_dotenv
from binance_sdk_derivatives_trading_usds_futures.derivatives_trading_usds_futures import DerivativesTradingUsdsFutures
from binance_common.configuration import ConfigurationRestAPI
from binance.error import ClientError

# Load environment variables from .env file
load_dotenv()

# Get API Key from environment variables
api_key = os.getenv("BINANCE_API_KEY_TESTNET")

# Path to the private key file
private_key_path = "test-prv-key.pem"
private_key_content = None

if os.path.exists(private_key_path):
    with open(private_key_path, 'r') as f:
        private_key_content = f.read()

# Base URL for the demo Futures API
base_url = "https://demo-fapi.binance.com"

print(f"Using API Key: {api_key[:10]}...")
print(f"Using Private Key from: {private_key_path}")
print(f"Using Base URL: {base_url}")

# Initialize client with provided keys and base URL
client = DerivativesTradingUsdsFutures(
    config_rest_api=ConfigurationRestAPI(api_key=api_key, private_key=private_key_content, base_path=base_url)
).rest_api

async def test_connection():
    # Test public endpoint (server time)
    print("\n--- Testing Public Endpoint (Server Time) ---")
    try:
        response = client._marketDataApi.check_server_time()
        print(f"Successfully fetched server time: {response.data().server_time}")
    except ClientError as e:
        print(f"Client Error fetching server time: {e.error_code} - {e.error_message}")
        return False
    except Exception as e:
        print(f"An unexpected error occurred while fetching server time: {e}")
        return False

    # Test authenticated endpoint (account balance)
    print("\n--- Testing Authenticated Endpoint (Account Balance) ---")
    if not api_key or not private_key_content:
        print("API Key or Private Key not found. Skipping authenticated test.")
        return False

    try:
        response = client._accountApi.futures_account_balance_v2()
        print("Successfully fetched account balance:")
        # For derivatives, balances are typically in the `assets` list within the account info
        non_zero_balance = [item for item in response.data() if float(item.balance) != 0.0]
        if non_zero_balance:
            for item in non_zero_balance:
                print(f"  Asset: {item.asset}, Wallet Balance: {item.balance}, Available Balance: {item.available_balance}")
        else:
            print("No non-zero balances found.")
        return True
    except ClientError as e:
        print(f"Client Error fetching account balance: {e.error_code} - {e.error_message}")
    except Exception as e:
        print(f"An unexpected error occurred while fetching account balance: {e}")
    return False

if __name__ == "__main__":
    import asyncio
    asyncio.run(test_connection())