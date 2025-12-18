#!/bin/bash

# Navigate to the project directory
cd /home/s1d/Projects/Hydra

# Activate the virtual environment
source .venv/bin/activate

# Ensure user_data directory exists (freqtrade create-userdir handles this)
# If user_data already exists, this command will still ensure the necessary subdirs are present.
python3 -m freqtrade create-userdir --userdir user_data

# Download historical data for the strategy's timeframe
python3 -m freqtrade download-data \
    --exchange binance \
    --pairs BTC/USDT ETH/USDT \
    --timeframe 5m \
    --timerange 20240101-20240107 \
    --config user_data/config.json

# Run Freqtrade in trade mode (dry-run)
python3 -m freqtrade trade \
    --config user_data/config.json \
    --strategy SimpleStrategy \
    --logfile user_data/freqtrade.log \
    --db-url sqlite:///user_data/tradesv3.dryrun.sqlite