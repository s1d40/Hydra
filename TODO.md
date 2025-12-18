# Project Hydra TODO List

## Phase 1: Setup & Connectivity (Sprint 1) - [COMPLETE]
- [x] Create base project directory structure.
- [x] Install and configure Freqtrade in dry-run mode.
- [x] Develop a script to read data from the Freqtrade SQLite database.
- [x] Test integrity: Freqtrade signals appear in the Python script.

## Phase 2: React Frontend & Basic Execution (Sprint 2) - [COMPLETE]
- [x] Scaffold React application (Vite + TypeScript).
- [x] Create core layout (Sidebar, Chart, Action Deck).
- [x] Implement FastAPI backend for Freqtrade signals.
- [x] Connect React frontend to FastAPI backend.
- [x] Implement initial BinanceExecutor using `binance-connector-python`.

## Phase 3: Enhanced UI & Advanced Execution (Sprint 3) - [COMPLETE]
- [x] Integrate `lightweight-charts` for real-time visualization.
- [x] Migration to `binance-connector-python` for Futures Testnet.
- [x] Update the React frontend to allow placing market buy orders.
- [x] Update the React frontend to display open orders.
- [x] Implement account balance display in frontend.
- [x] Integrate OHLCV data fetching via API and WebSocket in backend.
- [x] Update frontend chart component to consume OHLCV data from the new backend endpoints.

## Phase 4: Institutional Upgrade (Module 1-4) - [COMPLETE]
- [x] Implement `Volume Profile` calculation logic (Backend).
- [x] Implement `Cumulative Volume Delta (CVD)` data fetching (Backend).
- [x] Implement `Initial Balance (IB)` visualization (Frontend).
- [x] Implement `CVD` sub-chart visualization (Frontend).
- [x] Implement `Institutional Risk Deck` with dynamic sizing and R-Multiple (Frontend).
- [x] Implement `Institutional VWAP` with Standard Deviation bands.
- [x] Implement `Simplified DOM` / Liquidity Ladder.
- [x] Implement `Smart Money Concepts` (FVG & Liquidity Pools detection).

## Phase 5: Refinement & Process (Module 5) - [COMPLETE]
- [x] Implement `Trade Journaling & Tagging` (Persistent SQLite backend + UI Display).
- [x] Implement `Circuit Breaker` for tilt prevention (Backend enforcement + UI Overlay).
- [x] Improve UI/UX with Material Design principles (Journaling integration & Layout polish).
- [x] Resolve `Zombie WebSocket Connections` & `recvWindow` timing errors.
- [x] Fix `Chart Data Integrity` (Deduplication & Sorting layer).
- [x] Add historical data loading support in API (Backend kline range support).
- [ ] Implement true WebSocket streaming (Replacing current polling in backend).
- [ ] Implement frontend "infinite scroll" for historical data.
- [ ] Comprehensive error handling and user feedback.