# --- Do not remove these libs ---
from freqtrade.strategy import IStrategy
from pandas import DataFrame
import talib.abstract as ta
import freqtrade.vendor.qtpylib.indicators as qtpylib

class sniper_kc_ema_strategy(IStrategy):
    """
    Sniper KC/EMA Strategy
    
    This strategy is based on the provided Lua script, focusing on the core "Sniper"
    logic which uses EMA crosses filtered by a longer-term trend EMA.

    - Buy Signal: EMA(20) crosses above EMA(50) and close is above EMA(200).
    - Sell Signal: EMA(20) crosses below EMA(50) and close is below EMA(200).
    """

    # Strategy interface version - Required
    INTERFACE_VERSION = 3

    # Optimal timeframe for the strategy.
    # The Lua script did not specify one, so '1h' is used as a default.
    # You can change this to any timeframe supported by your exchange.
    timeframe = '1h'

    # Can this strategy go short?
    can_short: bool = True

    # Minimal ROI designed for the strategy.
    # This attribute will be overridden if the config file contains "minimal_roi"
    minimal_roi = {
        "0": 0.20,   # Tenta buscar 20%
        "40": 0.05,  # Se passar 40 min e tiver 5%, garante lucro
    }

    # Optimal stoploss designed for the strategy.
    # This attribute will be overridden if the config file contains "stoploss"
    stoploss = -0.10 # 10% stop-loss

    # Trailing stoploss
    trailing_stop = False

    # --- Indicator Definitions ---
    def populate_indicators(self, dataframe: DataFrame, metadata: dict) -> DataFrame:
        """
        Adds all necessary indicators to the given DataFrame
        """
        
        # EMAs
        dataframe['ema20'] = ta.EMA(dataframe, timeperiod=20)
        dataframe['ema50'] = ta.EMA(dataframe, timeperiod=50)
        dataframe['ema200'] = ta.EMA(dataframe, timeperiod=200)

        return dataframe

    # --- Entry Logic ---
    def populate_entry_trend(self, dataframe: DataFrame, metadata: dict) -> DataFrame:
        """
        Based on TA indicators, populates the entry_long and entry_short columns.
        """
        
        # --- LONG ENTRY ---
        # Condition: EMA20 crosses above EMA50, and the close is above the EMA200 (uptrend).
        dataframe.loc[
            (
                (qtpylib.crossed_above(dataframe['ema20'], dataframe['ema50'])) &
                (dataframe['close'] > dataframe['ema200'])
            ),
            'enter_long'] = 1

        # --- SHORT ENTRY ---
        # Condition: EMA20 crosses below EMA50, and the close is below the EMA200 (downtrend).
        dataframe.loc[
            (
                (qtpylib.crossed_below(dataframe['ema20'], dataframe['ema50'])) &
                (dataframe['close'] < dataframe['ema200'])
            ),
            'enter_short'] = 1

        return dataframe

    # --- Exit Logic ---
    def populate_exit_trend(self, dataframe: DataFrame, metadata: dict) -> DataFrame:
        """
        Based on TA indicators, populates the exit_long and exit_short columns.
        """

        # --- LONG EXIT ---
        # Condition: The sell signal (EMA20 crosses below EMA50) acts as an exit for long positions.
        dataframe.loc[
            (
                (qtpylib.crossed_below(dataframe['ema20'], dataframe['ema50']))
            ),
            'exit_long'] = 1
            
        # --- SHORT EXIT ---
        # Condition: The buy signal (EMA20 crosses above EMA50) acts as an exit for short positions.
        dataframe.loc[
            (
                (qtpylib.crossed_above(dataframe['ema20'], dataframe['ema50']))
            ),
            'exit_short'] = 1

        return dataframe
