import sqlite3
import pandas as pd
from sqlalchemy import create_engine, text
import os

class FreqtradeDataReader:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self.engine = None

    def _get_engine(self):
        """
        Creates and returns a SQLAlchemy engine for the SQLite database.
        Ensures read-only access to prevent 'Database Locked' errors.
        """
        if self.engine is None:
            self.engine = create_engine(f'sqlite:///{self.db_path}?mode=ro', echo=False)
        return self.engine

    def get_open_trades(self) -> pd.DataFrame:
        """
        Fetches all open trades from the trades table, ordered by open date.
        Returns a pandas DataFrame.
        """
        query = text("SELECT * FROM trades WHERE is_open = 1 ORDER BY open_date DESC")
        try:
            with self._get_engine().connect() as connection:
                df = pd.read_sql(query, connection)
            return df
        except Exception as e:
            print(f"Error reading from database: {e}")
            return pd.DataFrame()

    def get_all_trades(self) -> pd.DataFrame:
        """
        Fetches all trades from the trades table.
        """
        query = text("SELECT * FROM trades")
        try:
            with self._get_engine().connect() as connection:
                df = pd.read_sql(query, connection)
            return df
        except Exception as e:
            print(f"Error reading from database: {e}")
            return pd.DataFrame()

    def get_volume_profile(self, df: pd.DataFrame, bins: int = 50):
        """
        Calculates the Volume Profile from OHLCV data.
        """
        if df.empty:
            return []
        
        # Calculate price range
        min_price = df['low'].min()
        max_price = df['high'].max()
        
        if min_price == max_price:
            return []

        # Create bins
        price_bins = pd.cut(df['close'], bins=bins)
        
        # Group by bins and sum volume
        volume_profile = df.groupby(price_bins, observed=False)['volume'].sum().reset_index()
        
        # Extract mid-price for each bin
        volume_profile['price'] = volume_profile['close'].apply(lambda x: x.mid)
        
        return volume_profile[['price', 'volume']].to_dict(orient='records')

    def calculate_cvd(self, trades: list):
        """
        Calculates Cumulative Volume Delta (CVD) from a list of raw trades from Binance SDK.
        Aggregates by second to ensure unique timestamps for the chart.
        """
        if not trades:
            return []

        try:
            # Binance Trades Format from SDK:
            # { "id": 28457, "price": "4.00000100", "qty": "12.00000000", "quoteQty": "48.000012", 
            #   "time": 1499865549590, "isBuyerMaker": true, "isBestMatch": true }
            # Note: isBuyerMaker=true means the seller was the maker, so it was a SELL order? 
            # In Binance API, isBuyerMaker=true means the trade was a sell (taker sold to maker).
            
            df = pd.DataFrame(trades)
            df['amount'] = df['qty'].astype(float)
            df['delta'] = df.apply(lambda row: -row['amount'] if row['isBuyerMaker'] else row['amount'], axis=1)
            
            # Convert timestamp to seconds
            df['time'] = (df['time'] / 1000).astype(int)
            
            # Aggregate by time
            df_grouped = df.groupby('time')['delta'].sum().reset_index()
            df_grouped = df_grouped.sort_values('time')
            
            # Calculate cumulative sum
            df_grouped['cvd'] = df_grouped['delta'].cumsum()
            
            return df_grouped[['time', 'cvd']].to_dict(orient='records')
        except Exception as e:
            print(f"Error calculating CVD: {e}")
            return []

    def get_smc_data(self, df: pd.DataFrame):
        """
        Detects Smart Money Concepts like Fair Value Gaps (FVG) and Liquidity Pools.
        """
        if df.empty or len(df) < 3:
            return {"fvgs": [], "liquidity_pools": []}

        fvgs = []
        for i in range(2, len(df)):
            c1 = df.iloc[i-2]
            c2 = df.iloc[i-1]
            c3 = df.iloc[i]

            if c3['low'] > c1['high']:
                fvgs.append({
                    "type": "bullish",
                    "top": c3['low'],
                    "bottom": c1['high'],
                    "time": int(c2['time'])
                })
            
            if c3['high'] < c1['low']:
                fvgs.append({
                    "type": "bearish",
                    "top": c1['low'],
                    "bottom": c3['high'],
                    "time": int(c2['time'])
                })

        highs = df['high'].values
        lows = df['low'].values
        threshold = 0.0005 # 0.05%

        pools = []
        for i in range(len(df) - 10, len(df)):
            for j in range(i - 20, i):
                if j < 0: continue
                if abs(highs[i] - highs[j]) / highs[i] < threshold:
                    pools.append({"type": "eqh", "price": max(highs[i], highs[j]), "time": int(df.iloc[i]['time'])})
                if abs(lows[i] - lows[j]) / lows[i] < threshold:
                    pools.append({"type": "eql", "price": min(lows[i], lows[j]), "time": int(df.iloc[i]['time'])})

        return {"fvgs": fvgs, "liquidity_pools": pools}

if __name__ == "__main__":
    db_file = 'user_data/tradesv3.dryrun.sqlite'

    # Check if the database file exists
    if not os.path.exists(db_file):
        print(f"Database file not found at {db_file}. Please ensure Freqtrade has run and created it.")
    else:
        reader = FreqtradeDataReader(db_file)
        open_trades_df = reader.get_open_trades()

        if not open_trades_df.empty:
            print("Successfully retrieved open trades:")
            print(open_trades_df.head())

            # Example of fetching OHLCV data
            pair_to_fetch = open_trades_df['pair'].iloc[0]
            print(f"\nFetching OHLCV data for {pair_to_fetch}...")
            ohlcv_df = reader.get_ohlcv_data(pair_to_fetch)
            if not ohlcv_df.empty:
                print("Successfully fetched OHLCV data:")
                print(ohlcv_df.head())
            else:
                print("Failed to fetch OHLCV data.")

        else:
            print("No open trades found in the database or an error occurred.")