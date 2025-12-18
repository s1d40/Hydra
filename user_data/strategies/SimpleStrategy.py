# freqtrade_scanner/user_data/strategies/SimpleStrategy.py
# --- Do not remove these comments ---
# pylint: disable=too-many-lines
# pylint: disable=line-too-long
# pylint: disable=missing-docstring

# This file is a sample strategy template for Freqtrade.
# Fill it up with your logic the way you like.

# /s/ Simple strategy for dry-run to generate some signals
# This strategy will simply open a trade on every new candle if there's no open trade.

import logging
from typing import Dict, List
from pandas import DataFrame

from freqtrade.strategy import IStrategy

logger = logging.getLogger(__name__)


class SimpleStrategy(IStrategy):
    """
    This is a simple strategy designed to generate frequent buy signals in dry-run mode
    to test the data access layer. It opens a trade on every new candle if no trade is currently open.
    """
    timeframe = '5m' # Adjust to your needs
    minimal_roi = { "0": 0.01 } # Minimal ROI (just to satisfy Freqtrade requirements)
    stoploss = -0.1 # Stoploss (just to satisfy Freqtrade requirements)
    startup_candle_count = 10 # Number of candles to consider for startup period

    def populate_indicators(self, dataframe: DataFrame, metadata: Dict) -> DataFrame:
        """
        Adds indicators to the given dataframe.
        """
        # No complex indicators needed for this simple strategy
        return dataframe

    def populate_entry_trend(self, dataframe: DataFrame, metadata: Dict) -> DataFrame:
        """
        Generates buy signals.
        """
        # Always buy if no trade is open (for demonstration purposes)
        if len(dataframe[dataframe['volume'] > 0]) > self.startup_candle_count:
            dataframe.loc[:, 'enter_long'] = 1
        else:
            dataframe.loc[:, 'enter_long'] = 0

        return dataframe

    def populate_exit_trend(self, dataframe: DataFrame, metadata: Dict) -> DataFrame:
        """
        Generates sell signals.
        """
        # No specific exit logic, let stoploss handle it or keep it open for dry_run analysis
        dataframe.loc[:, 'exit_long'] = 0 # Keep trades open

        return dataframe
