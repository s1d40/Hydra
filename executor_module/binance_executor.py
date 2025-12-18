import os
import asyncio
from dotenv import load_dotenv

from binance_sdk_derivatives_trading_usds_futures.derivatives_trading_usds_futures import DerivativesTradingUsdsFutures
from binance_common.configuration import ConfigurationRestAPI
from binance.error import ClientError # Assuming ClientError is part of the binance-connector ecosystem

class BinanceExecutor:
    def __init__(self, api_key: str, private_key_path: str = None, secret_key: str = None, private_key_password: str = None, testnet: bool = True, market_type: str = 'future'):
        """
        Initializes the BinanceExecutor using binance-connector SDK.
        Supports Ed25519 (private_key_path) or HMAC (secret_key).
        Decrypts private key if password is provided.
        """
        if market_type != 'future':
            raise ValueError("This executor is currently designed for Futures trading only with binance-connector SDK.")

        private_key_content = None
        if private_key_path and os.path.exists(private_key_path):
            private_key_content = self._load_private_key(private_key_path, private_key_password)
        elif secret_key:
            # If using HMAC, secret_key will be used by ConfigurationRestAPI, 
            # though binance-connector usually expects private_key for Ed25519 for USD-M Futures.
            # For simplicity, we'll assume private_key_path is used for Ed25519.
            # If secret_key is an HMAC secret, we might need a different approach or confirm its usage with USD-M Futures Ed25519.
            # For now, we'll focus on Ed25519 via private_key_path as it was working in test_binance_connector.py.
            pass # Currently not directly using secret_key with DerivativesTradingUsdsFutures for signing.

        base_url = "https://demo-fapi.binance.com" if testnet else "https://fapi.binance.com"
        
        self.client = DerivativesTradingUsdsFutures(
            config_rest_api=ConfigurationRestAPI(api_key=api_key, private_key=private_key_content, base_path=base_url)
        ).rest_api

        print(f"BinanceExecutor initialized for {market_type.capitalize()} trading.")
        print(f"Target Base URL: {base_url}")
        print(f"API Key: {api_key[:10]}...")

    def _load_private_key(self, path, password=None):
        try:
            from cryptography.hazmat.primitives import serialization
            from cryptography.hazmat.backends import default_backend
            
            with open(path, 'rb') as f:
                key_data = f.read()
            
            pwd_bytes = password.encode() if password else None
            
            private_key = serialization.load_pem_private_key(
                key_data,
                password=pwd_bytes,
                backend=default_backend()
            )
            
            # Convert back to unencrypted PEM string for the SDK
            pem = private_key.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.PKCS8,
                encryption_algorithm=serialization.NoEncryption()
            )
            return pem.decode('utf-8')
        except Exception as e:
            print(f"Error loading private key: {e}. Attempting raw read.")
            # Fallback for unencrypted raw read if libraries fail or key is plain
            with open(path, 'r') as f:
                return f.read()

    async def get_account_info(self):
        try:
            response = await asyncio.to_thread(self.client._accountApi.futures_account_balance_v2, recv_window=10000)
            balance_data = response.data()
            
            # Filter for non-zero balances
            non_zero_balances = [
                {'asset': item.asset, 'balance': float(item.balance), 'available_balance': float(item.available_balance)}
                for item in balance_data if float(item.balance) != 0.0
            ]
            return non_zero_balances
        except ClientError as e:
            print(f"Client Error fetching account info: {e.error_code} - {e.error_message}")
            raise
        except Exception as e:
            print(f"An unexpected error occurred while fetching account info: {e}")
            raise

    async def get_exchange_info(self):
        """Fetches exchange information including available symbols."""
        try:
            response = await asyncio.to_thread(self.client.exchange_information)
            # The SDK returns a model. Convert to dict or return relevant parts.
            data = response.data()
            return data.to_dict()
        except Exception as e:
            print(f"Error fetching exchange info: {e}")
            return {"symbols": []}

    async def validate_symbol(self, symbol: str) -> bool:
        """Checks if a symbol is available and trading on the exchange."""
        symbol = symbol.replace('/', '').replace('-', '')
        info = await self.get_exchange_info()
        symbols = [s['symbol'] for s in info.get('symbols', []) if s['status'] == 'TRADING']
        return symbol in symbols

    async def get_klines(self, symbol: str, interval: str, limit: int = 500, start_time: int = None, end_time: int = None):
        """Fetches OHLCV data."""
        try:
            # Map common pair formats
            symbol = symbol.replace('/', '').replace('-', '')
            # Correct method name in this SDK is kline_candlestick_data
            response = await asyncio.to_thread(
                self.client.kline_candlestick_data, 
                symbol=symbol, 
                interval=interval, 
                limit=limit,
                start_time=start_time,
                end_time=end_time
            )
            return response.data()
        except Exception as e:
            print(f"Error fetching klines for {symbol}: {e}")
            return []

    async def get_trades(self, symbol: str, limit: int = 500):
        """Fetches recent trades for CVD calculation."""
        try:
            symbol = symbol.replace('/', '').replace('-', '')
            response = await asyncio.to_thread(self.client.recent_trades_list, symbol=symbol, limit=limit)
            # Convert models to dicts
            return [t.to_dict() for t in response.data()]
        except Exception as e:
            print(f"Error fetching trades for {symbol}: {e}")
            return []

    async def get_order_book(self, symbol: str, limit: int = 100):
        """Fetches Order Book (depth) data."""
        try:
            symbol = symbol.replace('/', '').replace('-', '')
            response = await asyncio.to_thread(self.client.order_book, symbol=symbol, limit=limit)
            # Convert model to dict
            return response.data().to_dict()
        except Exception as e:
            print(f"Error fetching order book for {symbol}: {e}")
            return {"bids": [], "asks": []}

    async def get_daily_pnl(self):
        """Fetches realized PnL for the last 24 hours."""
        try:
            import time
            end_time = int(time.time() * 1000)
            start_time = end_time - (24 * 60 * 60 * 1000)
            
            # income_type "REALIZED_PNL"
            response = await asyncio.to_thread(
                self.client._accountApi.get_income_history,
                income_type="REALIZED_PNL",
                start_time=start_time,
                end_time=end_time,
                recv_window=10000
            )
            
            incomes = response.data()
            total_pnl = sum(float(i.income) for i in incomes)
            return total_pnl
        except Exception as e:
            print(f"Error fetching daily PnL: {e}")
            return 0.0

    async def get_open_orders(self, symbol: str = None):
        """
        Fetches all open orders for a given symbol, or all open orders if no symbol is provided.
        """
        try:
            response = await asyncio.to_thread(self.client._tradeApi.current_all_open_orders, symbol=symbol, recv_window=10000)
            # Convert models to dicts
            return [o.to_dict() for o in response.data()]
        except ClientError as e:
            print(f"Client Error fetching open orders: {e.error_code} - {e.error_message}")
            raise
        except Exception as e:
            print(f"An unexpected error occurred while fetching open orders: {e}")
            raise

    async def create_market_buy_order(self, pair: str, quote_order_qty: float):
        """
        Creates a market buy order using quote order quantity for Futures.
        This will require fetching current price to convert quote_order_qty to base quantity.
        """
        print(f"Attempting to create market buy order for {pair} with {quote_order_qty} quote quantity.")
        try:
            # 1. Get the current price from the market data API
            mark_price_response = self.client.mark_price(symbol=pair)
            
            if not mark_price_response.data():
                raise Exception(f"Could not fetch mark price data for {pair}")
            
            # The 'mark_price' attribute should be directly accessible on the response data object.
            current_price = float(mark_price_response.data().actual_instance.mark_price) 

            if not current_price:
                raise Exception(f"Could not determine current price for {pair}")
            
            # 2. Fetch Exchange Information to get quantity precision
            exchange_info = self.client.exchange_information()
            symbol_info = next((s for s in exchange_info.data().symbols if s.symbol == pair), None)
            
            if not symbol_info:
                raise Exception(f"Could not find symbol information for {pair}")
            
            quantity_precision = symbol_info.quantity_precision
            
            # 3. Calculate base asset quantity
            raw_quantity = quote_order_qty / current_price
            
            # 4. Round to the correct precision
            # Using format to round properly to decimal places
            formatted_quantity = "{:0.{}f}".format(raw_quantity, quantity_precision)
            final_quantity = float(formatted_quantity)

            # Now place the order using the trade API
            # USDM Futures Order Endpoint: /fapi/v1/order
            # Assuming a function like new_order_usd_m in the trade API
            # Parameters typically include symbol, side, type, quantity
            
            # The binance-connector SDK expects quantity as string.
            # Precision handling should be done, but for now, simple string conversion.
            
            # Constants for order
            SIDE_BUY = 'BUY'
            ORDER_TYPE_MARKET = 'MARKET'

            order_response = self.client._tradeApi.new_order(
                symbol=pair,
                side=SIDE_BUY,
                type=ORDER_TYPE_MARKET,
                quantity=final_quantity,
                recv_window=10000
            )
            
            # The SDK returns a model instance. Convert to dict for easier journaling and JSON response.
            result = order_response.data().to_dict()
            print(f"Market buy order placed successfully: {result}")
            return result

        except ClientError as e:
            print(f"Client Error placing market buy order: {e.error_code} - {e.error_message}")
            raise
        except Exception as e:
            print(f"An unexpected error occurred while placing market buy order: {e}")
            raise

async def main():
    load_dotenv()
    api_key = os.getenv("BINANCE_API_KEY_TESTNET")
    private_key_file = "test-prv-key.pem" 

    auth_kwargs = {'api_key': api_key, 'testnet': True}
    if os.path.exists(private_key_file):
        auth_kwargs['private_key_path'] = private_key_file
    
    if not api_key:
        print("Please ensure BINANCE_API_KEY_TESTNET is set in a .env file.")
        return

    executor = BinanceExecutor(**auth_kwargs)
    try:
        print("\n--- Testing Account Balance ---")
        balance = await executor.get_account_info()
        print("Successfully fetched account balance:")
        if balance:
            for item in balance:
                print(f"  Asset: {item['asset']}, Balance: {item['balance']}, Available: {item['available_balance']}")
        else:
            print("No non-zero balances found.")
        
        # --- Testing Market Buy Order (Example) ---
        # NOTE: This will attempt to place a LIVE order on the testnet. 
        # Only enable if you understand the implications.
        # It's recommended to test balance first, and then manually confirm order placement.
        # For a real scenario, you would have logic to determine pair and quantity.

        # Example values:
        # pair_to_trade = "BTCUSDT" # Futures pair
        # quote_amount_usdt = 200.0 # Amount in USDT

        # print(f"\n--- Testing Market Buy Order for {pair_to_trade} ---")
        # order_result = await executor.create_market_buy_order(pair_to_trade, quote_amount_usdt)
        # print(f"Order Result: {order_result}")

    except Exception as e:
        print(f"Error during main execution: {e}")

if __name__ == '__main__':
    asyncio.run(main())