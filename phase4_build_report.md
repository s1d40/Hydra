## Phase 4 Build Report - Institutional Upgrade

### Accomplished Tasks:

1.  **Institutional Metrics Backend (Volume Profile & CVD)**
    *   **Volume Profile**: Implemented calculation logic in `FreqtradeDataReader` using configurable price bins to sum volume at specific price levels from OHLCV data.
    *   **Cumulative Volume Delta (CVD)**: Developed a cumulative delta tracker that analyzes raw trade data (Buyer vs. Maker) to visualize aggressive buying/selling pressure over time.
    *   **Backend Integration**: Exposed new REST endpoints in `api_server/main.py` for `/api/v1/volume_profile` and `/api/v1/cvd` using the standard `binance-connector` SDK.

2.  **Smart Money Concepts (SMC) Detection**
    *   **Fair Value Gaps (FVG)**: Implemented an algorithm to detect 3-candle displacement patterns (Bullish and Bearish imbalances).
    *   **Liquidity Pools (EQH/EQL)**: Created detection logic for Equal Highs and Equal Lows within a defined proximity threshold (0.05%) to identify potential stop-hunt zones.

3.  **Advanced Visualization (Frontend)**
    *   **Initial Balance (IB)**: Added visualization for the first hour of trading (IB High/Low) as a statistical anchor for the session.
    *   **CVD Sub-chart**: Integrated a synchronized secondary chart beneath the main price chart specifically for real-time CVD tracking.
    *   **SMC Overlays**: Implemented dynamic drawing of FVG boxes and Liquidity Level lines directly on the `lightweight-charts` instance.
    *   **Simplified DOM**: Built a real-time Depth of Market (DOM) / Liquidity Ladder component visualizing order book depth with relative size bars.

4.  **Institutional Risk Deck**
    *   **Quantitative Calibration**: Implemented a dynamic risk calculator that computes position size (USDT) based on a user-defined account risk percentage and technical Stop Loss level.
    *   **R-Multiple Tracking**: Added real-time calculation of the Risk/Reward ratio (R-Multiple) to ensure institutional-grade asymmetry (targeting > 2R).

### Technical Details:

*   **SDK Standardization**: Rigorously maintained the move away from CCXT, utilizing `binance-sdk-derivatives-trading-usds-futures` for all market data and execution.
*   **Data Aggregation**: Optimized CVD calculation to aggregate trades by second, ensuring unique timestamps for chart compatibility while preserving delta accuracy.
*   **Chart Synchronization**: Implemented cross-chart time-scale synchronization, allowing the Price chart and CVD chart to scroll and zoom in unison.
