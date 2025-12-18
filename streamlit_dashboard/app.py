import streamlit as st
import pandas as pd
import os
import sys
import json
from dotenv import load_dotenv

# --- PATH SETUP ---
# Add parent directories to Python path to import custom modules
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

# --- MODULE IMPORTS ---
from data_access.data_reader import FreqtradeDataReader
from executor_module.binance_executor_new import BinanceExecutor

# --- PAGE CONFIG ---
st.set_page_config(layout="wide", page_title="Hydra Live Dashboard")

# --- HELPER FUNCTIONS ---

def ohlcv_to_lightweight_chart_format(df: pd.DataFrame):
    """Converts OHLCV DataFrame to the format required by Lightweight Charts."""
    df['time'] = (df['timestamp'].astype(int) / 10**9).astype(int)
    return df[['time', 'open', 'high', 'low', 'close']].to_dict(orient='records')

def create_trade_marker(trade: pd.Series):
    """Creates a single entry marker for a given trade."""
    entry_time = int(pd.to_datetime(trade['open_date']).timestamp())
    return [{
        'time': entry_time,
        'position': 'belowBar',
        'color': '#2196F3',
        'shape': 'arrowUp',
        'text': f"Signal: Buy @ {trade['open_rate']:.4f}"
    }]

def render_lightweight_chart(ohlcv_data: list, markers_data: list, pair: str):
    """Renders the Lightweight Chart component with real-time price line."""
    ohlcv_json = json.dumps(ohlcv_data)
    markers_json = json.dumps(markers_data)
    
    with open("streamlit_dashboard/lightweight-charts.standalone.production.js", "r") as f:
        lightweight_charts_js = f.read()

    # The pair format for the API call needs to be changed (e.g., 'BTC/USDT' -> 'BTC-USDT')
    api_pair = pair.replace('/', '-')

    chart_html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <title>Chart</title>
        <style>
            html, body {{ margin: 0; padding: 0; height: 100%; background-color: #131722; }}
            #chart-container {{ width: 100%; height: 100%; }}
        </style>
    </head>
    <body>
        <div id="chart-container"></div>
        <script>{lightweight_charts_js}</script>
        <script>
            document.addEventListener('DOMContentLoaded', function() {{
                const chartContainer = document.getElementById('chart-container');
                const chart = LightweightCharts.createChart(chartContainer, {{
                    width: chartContainer.clientWidth,
                    height: 500,
                    layout: {{ background: {{ type: 'solid', color: '#131722' }}, textColor: '#d1d4dc' }},
                    grid: {{ vertLines: {{ color: '#2a2e39' }}, horzLines: {{ color: '#2a2e39' }} }},
                    timeScale: {{ timeVisible: true, secondsVisible: false }},
                    crosshair: {{ mode: LightweightCharts.CrosshairMode.Normal }},
                    watermark: {{
                        visible: true, fontSize: 24, horzAlign: 'left', vertAlign: 'top',
                        color: 'rgba(255, 255, 255, 0.2)', text: '{pair}'
                    }},
                }});
                
                const candlestickSeries = chart.addSeries(LightweightCharts.CandlestickSeries, {{
                    upColor: '#26a69a', downColor: '#ef5350', borderDownColor: '#ef5350',
                    borderUpColor: '#26a69a', wickDownColor: '#ef5350', wickUpColor: '#26a69a',
                }});
                
                const ohlcv_data_js = {ohlcv_json};
                candlestickSeries.setData(ohlcv_data_js);

                const markers_data_js = {markers_json};
                LightweightCharts.createSeriesMarkers(candlestickSeries, markers_data_js);
                
                chart.timeScale().fitContent();

                // --- Real-time Update Logic ---
                if (ohlcv_data_js.length > 0) {{
                    const lastPrice = ohlcv_data_js[ohlcv_data_js.length - 1].close;
                    const priceLine = candlestickSeries.createPriceLine({{
                        price: lastPrice,
                        color: 'rgba(255, 100, 100, 0.8)',
                        lineWidth: 2,
                        lineStyle: LightweightCharts.LineStyle.Dashed,
                        axisLabelVisible: true,
                        title: 'Live',
                    }});

                    async function fetchAndUpdate() {{
                        try {{
                            const response = await fetch('http://localhost:8001/api/v1/price/{api_pair}');
                            if (!response.ok) return;

                            const data = await response.json();
                            if (data && data.price) {{
                                priceLine.applyOptions({{ price: data.price }});
                            }}
                        }} catch (e) {{
                            // console.error("Price fetch error:", e);
                        }}
                    }}

                    setInterval(fetchAndUpdate, 1000);
                }}

                // Auto-resize chart
                new ResizeObserver(entries => {{
                    if (entries.length > 0 && entries[0].target === chartContainer) {{
                        chart.applyOptions({{ width: entries[0].contentRect.width }});
                    }}
                }}).observe(chartContainer);
            }});
        </script>
    </body>
    </html>
    """
    st.components.v1.html(chart_html, height=520, scrolling=False)


# --- MAIN APP LOGIC ---

def main():
    st.title("Hydra Live Signal Dashboard")

    # --- INITIALIZE DATA READER ---
    db_file = 'user_data/tradesv3.dryrun.sqlite'
    if not os.path.exists(db_file):
        st.error(f"Database file not found at {db_file}. Is Freqtrade running?")
        return
    reader = FreqtradeDataReader(db_file)

    # --- LOAD OPEN TRADES ---
    open_trades_df = reader.get_open_trades()

    # --- SIDEBAR (ALERTS) ---
    st.sidebar.title("🚨 Open Signals")
    
    if open_trades_df.empty:
        st.sidebar.info("No open signals found. Waiting for Freqtrade...")
        st.info("No actionable signals at the moment. The dashboard will update when Freqtrade finds a new opportunity.")
        return

    # Create a list of labels for the radio buttons
    trade_labels = [
        f"{row['pair']} ({row['strategy']}) - Opened at {row['open_date']}"
        for index, row in open_trades_df.iterrows()
    ]
    
    # Use radio buttons for selection. The index of the label corresponds to the df index.
    selected_label = st.sidebar.radio("Select a signal to analyze:", trade_labels, index=0)
    selected_index = trade_labels.index(selected_label)
    selected_trade = open_trades_df.iloc[selected_index]


    # --- MAIN PANEL (CHART & ACTION) ---
    
    st.header(f"Analysis for: **{selected_trade['pair']}**")
    st.write(f"Strategy: `{selected_trade['strategy']}` | Signal Time: `{selected_trade['open_date']}`")
    
    # --- CHART ---
    ohlcv_df = reader.get_ohlcv_data(selected_trade['pair'], timeframe='5m', limit=200)
    if not ohlcv_df.empty:
        chart_data = ohlcv_to_lightweight_chart_format(ohlcv_df)
        marker_data = create_trade_marker(selected_trade)
        render_lightweight_chart(chart_data, marker_data, selected_trade['pair'])
    else:
        st.warning(f"Could not fetch OHLCV data for {selected_trade['pair']}.")

    # --- ACTION DECK ---
    st.subheader("Action Deck")
    action_container = st.container(border=True)
    col1, col2 = action_container.columns([3, 1])

    with col1:
        st.metric("Entry Signal Price", f"{selected_trade['open_rate']:.4f}")
        st.metric("Recommended Stake", f"{selected_trade['stake_amount']:.2f} USDT")
        
        # Allow user to override stake amount
        execution_amount = st.number_input(
            "Execution Amount (USDT)",
            min_value=10.0, # Binance minimum order size
            value=selected_trade['stake_amount'],
            step=10.0,
            help="Amount in USDT to be executed for the market buy order."
        )

    with col2:
        if st.button("🚀 EXECUTE ORDER", use_container_width=True, type="primary"):
            try:
                load_dotenv()
                api_key = os.getenv("BINANCE_API_KEY_TESTNET")
                private_key_file = "test-prv-key.pem"

                if not api_key or not private_key_file:
                    st.error("API credentials not found in environment.")
                else:
                    with st.spinner("Placing order..."):
                        executor = BinanceExecutor(api_key, private_key_file, testnet=True)
                        st.info(f"Executing MARKET BUY for {execution_amount} USDT of {selected_trade['pair']}...")
                        
                        order_result = executor.create_market_buy_order(
                            pair=selected_trade['pair'],
                            quote_order_qty=execution_amount
                        )
                        
                        st.success("✅ Order placed successfully!")
                        st.json(order_result)

            except Exception as e:
                st.error(f"Failed to place order: {e}")

        if st.button("❌ IGNORE SIGNAL", use_container_width=True):
            st.info("Signal ignored. (This feature is not yet implemented).")

if __name__ == "__main__":
    main()