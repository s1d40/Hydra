# Hydra Project

Hydra is a hybrid crypto trading platform that bridges the gap between AI-powered market scanning and institutional-grade manual execution. It combines **Freqtrade** as an automated scanner with a high-performance **FastAPI** backend and a modern **React** dashboard for real-time visualization and execution.

![Hydra Dashboard](Screenshots/Screenshot%20from%202025-12-18%2004-56-22.png)

## Core Philosophy

Hydra is designed for traders who want the efficiency of AI scanning but require the control and precision of manual execution. It utilizes "Smart Money Concepts" (SMC), Order Flow analysis, and Synchronized Momentum indicators to identify high-probability setups, which are then presented to a human operator for validation and execution on the Binance Futures market.

## Key Features

- **Automated Scanning**: Utilizes Freqtrade in dry-run mode to perpetually scan the market using advanced strategies.
- **Institutional Charting**: Perfectly synchronized multi-pane charts (Price, Volume, CVD, MACD/RSI/ADX) powered by `lightweight-charts` with zero timeline offset.
- **Momentum-Aware Indicators**: Advanced MACD with 4-color momentum states and integrated volume profile analysis.
- **Order Flow Visualization**: Real-time Cumulative Volume Delta (CVD) and per-bar Market Delta integrated into the main price action.
- **SMC Intelligence**: Automatic detection of Fair Value Gaps (FVG) and Liquidity Pools (EQH/EQL).
- **Execution Engine**: Direct integration with Binance Futures via `binance-connector` and Ed25519 authentication.
- **Trade Journaling**: Integrated system to record setups, conviction levels, and R-Multiple rationale for every trade.
- **Risk Management**: "Psychology Protection" circuit breaker that halts trading based on daily PnL limits.
- **Real-time Order Book**: High-speed depth-of-market visualization via WebSockets with robust concurrency management.

## Architecture

Hydra follows a microservices-based approach:

1.  **Scanner (Freqtrade)**: Analyzes data and writes signals to a local SQLite database.
2.  **API Layer (FastAPI)**: Serves as the central nervous system, bridging the scanner, Binance API, and the frontend.
3.  **Frontend (React/TypeScript)**: A high-performance trading dashboard built with Vite and MUI.
4.  **Execution Module**: Handles authenticated requests to Binance using secure asymmetric keys.

## Directory Structure

- `api_server/`: FastAPI backend implementation.
- `frontend/`: React dashboard source code.
- `executor_module/`: Binance execution and stream management.
- `data_access/`: Local database and journal management.
- `freqtrade-strategies/`: Custom Freqtrade scanning strategies.
- `user_data/`: Configuration and persistent data storage.

## Getting Started

### Prerequisites

- Python 3.12+
- Node.js & npm
- Binance Account (Testnet recommended for initial setup)

### Installation

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/s1d40/Hydra.git
    cd Hydra
    ```

2.  **Setup Python Environment**:
    ```bash
    python -m venv .venv
    source .venv/bin/activate
    pip install -r requirements.txt # Ensure requirements.txt is generated
    ```

3.  **Setup Frontend**:
    ```bash
    cd frontend
    npm install
    ```

4.  **Environment Variables**:
    Create a `.env` file in the root directory with your Binance API keys:
    ```env
    BINANCE_API_KEY_TESTNET=your_api_key
    ```

### Running the Platform

1.  **Start the Scanner**:
    ```bash
    ./run_freqtrade.sh
    ```

2.  **Launch the API Server**:
    ```bash
    uvicorn api_server.main:app --reload --port 8000
    ```

3.  **Start the Frontend**:
    ```bash
    cd frontend
    npm run dev
    ```

## Development Progress

The project is currently in **Phase 6** of development, focusing on institutional stability and advanced visualization. See `phase6_build_report.md` for the latest technical updates.

## License

This project is licensed under the MIT License - see the LICENSE file for details.

---
*Disclaimer: Trading cryptocurrencies involves significant risk. Hydra is a tool for information and execution assistance; always trade responsibly.*
