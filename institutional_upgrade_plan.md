# Institutional Upgrade Plan for Hydra

**Based on:** *Technical Dossier on Institutional Operations: Market Mechanics, Order Flow, and Probabilistic Management*

## Introduction
This document outlines the roadmap to transform the Hydra trading platform from a retail-focused tool into an **Institutional Grade** operational desk. The objective is to shift the user's focus from simple price patterns to **Value, Liquidity, and Order Flow**, enabling the exploitation of short-term inefficiencies through asymmetric risk models.

---

## Module 1: Auction Market Theory (AMT) & Profiling
**Goal:** Transition visualization from 2D (Price/Time) to 3D (Price/Time/Volume) to identify "Value" vs. "Price."

### 1.1 Session Volume Profile (SVP)
*   **Concept:** Identify High Volume Nodes (Acceptance) and Low Volume Nodes (Rejection).
*   **Implementation:**
    *   **Backend:** Compute volume at specific price levels for the current session/visible range using Python/Pandas.
    *   **Frontend:** Overlay a horizontal histogram on the `TradingChart` (Right or Left aligned) representing volume at price.

### 1.2 Initial Balance (IB) Visualization
*   **Concept:** The first hour of trading establishes the day's baseline.
*   **Implementation:**
    *   **Logic:** Automatically calculate the High and Low of the first 60 minutes of the trading session.
    *   **Visual:** Plot these levels as horizontal lines extending through the day.
    *   **Insight:** Help the trader classify the "Day Type" (Trend, Normal, Neutral).

### 1.3 Institutional VWAP
*   **Concept:** The institutional benchmark for "Fair Value."
*   **Implementation:**
    *   **Visual:** Plot the Standard VWAP (Volume Weighted Average Price).
    *   **Bands:** Add Standard Deviation bands (1SD, 2SD, 3SD) to identify statistical extremes (overbought/oversold relative to volume).

---

## Module 2: Order Flow & Microstructure (The "Trigger")
**Goal:** Provide "X-Ray vision" into buying/selling aggression (Delta) and Passive Liquidity.

### 2.1 Cumulative Volume Delta (CVD) Pane
*   **Concept:** Track the net difference between aggressive Buy and Sell volume to spot **Delta Divergences** (e.g., Price Low + Delta Higher Low = Absorption).
*   **Implementation:**
    *   **Data:** Fetch tick-level buy/sell volume data from Binance.
    *   **Visual:** A new sub-chart below the main price chart displaying the cumulative delta line.

### 2.2 Simplified DOM (Depth of Market)
*   **Concept:** Visualize "Passive Liquidity" (Limit Orders) acting as walls or magnets.
*   **Implementation:**
    *   **Data:** Stream the Order Book (Top 10-20 bids/asks) via Binance WebSocket.
    *   **UI:** A real-time table or "ladder" in the Sidebar or Action Deck showing pending liquidity.

### 2.3 Imbalance Markers
*   **Concept:** Highlight specific moments of extreme aggression.
*   **Implementation:**
    *   **Visual:** Mark candles on the chart (e.g., with distinct icons or colors) where buy/sell imbalance exceeds a threshold (e.g., 300%).

---

## Module 3: Institutional Risk Management
**Goal:** Replace emotional sizing with mathematical probability.

### 3.1 The Institutional "Action Deck"
*   **Concept:** Dynamic position sizing based on risk parameters.
*   **Implementation:**
    *   **Inputs:** Add fields for "Account Risk %" (e.g., 1%), "Technical Stop Loss Price", and optional "Kelly Criterion Fraction".
    *   **Calculation:** Automatically compute the `Quantity` of contracts to trade based on the distance to the Stop Loss and the Account Risk.

### 3.2 Asymmetry (R-Multiple) Display
*   **Concept:** Ensure the trade has a positive expectancy.
*   **Implementation:**
    *   **Visual:** Display the Risk:Reward ratio (e.g., "1:4") dynamically as the user sets Stop Loss and Take Profit levels.

---

## Module 4: Smart Money Concepts (SMC) & Liquidity
**Goal:** Identify "Liquidity Pools" and "Trapped Traders."

### 4.1 Liquidity Pool Highlights
*   **Concept:** Price gravitates towards "Stop Hunts."
*   **Implementation:**
    *   **Algo:** Detect and extend lines for "Equal Highs/Lows" (Double Tops/Bottoms) and Daily Highs/Lows.

### 4.2 Fair Value Gaps (FVG)
*   **Concept:** Inefficiencies where price must return to rebalance.
*   **Implementation:**
    *   **Algo:** Identify 3-candle patterns with gaps between Candle 1 and Candle 3.
    *   **Visual:** Highlight these zones as rectangles on the chart until they are "filled."

---

## Module 5: Psychology & Process
**Goal:** Enforce discipline and "Metacognition."

### 5.1 Trade Journaling & Tagging
*   **Concept:** Audit the "Edge" and ensure adherence to the plan.
*   **Implementation:**
    *   **UI:** Require a "Tag" for every trade execution (e.g., "Setup: Delta Divergence", "Conviction: High").

### 5.2 The "Circuit Breaker"
*   **Concept:** Prevent "Tilt."
*   **Implementation:**
    *   **Logic:** Disable the "Execute" button for the session if the daily loss exceeds a user-defined threshold.

---

## Recommended Phase 1 Implementation
To immediately shift the platform towards an institutional tool, begin with:

1.  **Backend:** Implement `Volume Profile` calculation logic.
2.  **Backend:** Implement `Cumulative Volume Delta (CVD)` data fetching.
3.  **Frontend:** Visualize the **Volume Profile** on the main chart.
4.  **Frontend:** Add the **CVD** pane below the main chart.
