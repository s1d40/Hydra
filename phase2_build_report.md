# Project Hydra - Phase 2 Build Report & Architectural Decision

## 1. Summary of Work Accomplished (Post-Phase 1)

Following the initial setup described in `phase1_build_report.md`, significant progress was made in functionalizing and refining the three core modules of the application.

### 1.1. Executor Module (`BinanceExecutor`)

The initial goal was to test and validate the existing `BinanceExecutor`.

*   **Initial State:** The module used a manual implementation of Ed25519 request signing.
*   **Challenge:** Initial tests failed with a `401 Unauthorized` error, indicating a persistent authentication problem.
*   **Evolution & Solution:**
    1.  We attempted to replace the manual code with the `python-binance` library, but discovered it did not support the project's Ed25519 authentication method.
    2.  After further research, we pivoted to the official **`binance-connector`** SDK, which is designed for this purpose.
    3.  After debugging the library's specific parameter requirements (`api_key` vs `key`) and resolving a user configuration issue (Testnet vs. Mainnet keys), we achieved **successful authentication**. The executor is now functional and can communicate with the Binance Testnet.

### 1.2. Data Access Layer (`FreqtradeDataReader`)

*   The data reader was enhanced to include a `get_open_trades()` method. This allows the application to query the Freqtrade database specifically for active signals (`is_open = 1`), which is the foundation of the live alert dashboard.

### 1.3. UI and Charting (`Streamlit Dashboard`)

The Streamlit dashboard underwent a complete overhaul, evolving from a simple historical viewer into a functional, real-time trading tool.

*   **Initial State:** A historical viewer that displayed all past trades and plotted them on a static chart.
*   **Evolution & Solution:**
    1.  **Full Refactor:** The application was rewritten to feature the three-panel design from the specification: an "Open Signals" sidebar, a main chart panel, and an "Action Deck".
    2.  **Live Integration:** The dashboard was connected to the working `BinanceExecutor`, enabling the "Execute Order" button to place live market orders on the exchange.
    3.  **Charting Engine Debugging:** We encountered and resolved a series of complex Javascript errors (`TypeError: chart.addCandlestickSeries is not a function`, `SyntaxError: Unexpected token '<'`). This was traced to an API version mismatch in the local `lightweight-charts.standalone.production.js` file, which was fixed by meticulously replicating the syntax from the known-good `test_chart.html` example.
    4.  **Real-time Feature Implementation:** To address the limitations of Streamlit's refresh model, a hybrid architecture was developed:
        *   A **FastAPI server** (`realtime_server.py`) was created to provide a live price feed.
        *   The frontend chart was enhanced with Javascript to connect to this server, displaying a **moving horizontal price line** that updates every second without reloading the page.

## 2. Decision to Pivot Architecture

The user has expressed a desire for a much richer, fully interactive charting interface, similar to a professional broker UI. This includes features like:
*   Real-time candle "painting".
*   Timeframe selection.
*   Support for multiple technical indicators.

While the current Streamlit-based app is functional, it is not architecturally suited for this level of complexity. Each new interactive feature would require significant workarounds and lead to a slow and difficult-to-maintain application.

Therefore, a decision has been made to pivot the frontend architecture.

## 3. Proposed Phase 2 Architecture: React SPA

To achieve the project's long-term vision, we will build the frontend as a modern, standalone **Single-Page Application (SPA)**.

*   **Application Type:** A modern, real-time, single-page web application.

*   **Architecture:**
    *   **Frontend:** A **React** application built with **TypeScript** and initialized using **Vite**. All UI components will be developed here.
    *   **Backend API:** The existing **Python FastAPI** server will be expanded to serve all data required by the React frontend (trade signals, historical data, indicators, real-time prices).
    *   **Signal Generation:** **Freqtrade** will continue to run in the background, unchanged.

*   **Visual Design & UI/UX:**
    *   **Theme:** A professional **dark theme**.
    *   **Styling:** Use of the **Material-UI (MUI)** component library for a polished, consistent, and responsive user interface.
    *   **Layout:** A responsive multi-panel layout (Sidebar, Chart, Action Deck) that is fast and updates without page reloads.

## 4. Next Steps

Upon user approval, the next immediate action is to **scaffold the new React application in a `frontend` directory** and begin building the core layout and components.
