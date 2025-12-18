# Project Hydra

## Overview
Hydra is a hybrid crypto trading platform that combines automated market scanning with manual execution control.
It utilizes **Freqtrade** as an AI-powered scanner to identify trading opportunities (signals) in "dry-run" mode. These signals are presented to a human operator via a dashboard for validation and final execution.

## Architecture
The system follows a microservices-like architecture based on database events:

1.  **Scanner (Freqtrade):** Runs perpetually, analyzing market data and writing trade signals to a local SQLite database (`tradesv3.dryrun.sqlite`).
2.  **API Layer (FastAPI):** Exposes the Freqtrade database data to the frontend via a REST API.
3.  **Frontend (React/Vite):** A modern web dashboard for monitoring signals.
    *   *Note: A Streamlit prototype also exists in `streamlit_dashboard/`.*
4.  **Execution:** Manual execution logic (currently implemented in the Streamlit prototype via `BinanceExecutor`) allows the user to authorize trades on a live Binance account.

## Directory Structure
*   `api_server/`: FastAPI backend server.
*   `frontend/`: React (Vite) frontend application.
*   `streamlit_dashboard/`: Prototype dashboard using Streamlit.
*   `freqtrade-strategies/`: Custom Freqtrade strategies.
*   `user_data/`: Freqtrade configuration, database, and logs.
*   `executor_module/`: Python logic for executing trades on Binance (CCXT).
*   `data_access/`: Python modules for reading Freqtrade's SQLite database.

## Setup & Usage

### Prerequisites
*   Python 3.12+
*   Node.js & npm (for the React frontend)
*   Binance API Keys (Testnet or Real)

### 1. Environment Setup
The project uses a Python virtual environment:
```bash
source .venv/bin/activate
```

### 2. Running the Scanner (Freqtrade)
To start the market scanner in dry-run mode:
```bash
./run_freqtrade.sh
```
*This command initializes the user directory, downloads sample data, and starts the bot.*

### 3. Running the API Server
The API server bridges the database and the frontend:
```bash
uvicorn api_server.main:app --reload --port 8000
```
*Access at: http://localhost:8000*

### 4. Running the Frontend (React)
```bash
cd frontend
npm install  # First time only
npm run dev
```
*Access at: http://localhost:5173*

### 5. Running the Dashboard (Streamlit Prototype)
Alternatively, you can run the Streamlit dashboard:
```bash
streamlit run streamlit_dashboard/app.py
```

## Key Configuration Files
*   `user_data/config.json`: Freqtrade configuration (pairs, timeframe, dry-run settings).
*   `.env`: API keys and secrets (Git-ignored).
*   `api_server/main.py`: Entry point for the backend API.
*   `frontend/vite.config.ts`: Frontend build configuration.

## Development Notes
*   **Database:** The `tradesv3.dryrun.sqlite` file is the central source of truth for signals. The API server reads from this file.
*   **Security:** API keys should strictly be kept in `.env` and never committed.
*   **Execution:** The execution module currently resides in Python. Integration with the React frontend likely requires the API server to expose execution endpoints that call `executor_module`.
