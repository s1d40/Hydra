import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { Box, Typography, CircularProgress, Alert, IconButton, Collapse } from '@mui/material';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import SignalList from './components/SignalList';
import TradingChart from './components/TradingChart';
import TimeframeSelector from './components/TimeframeSelector';
import ActionDeck from './components/ActionDeck';
import type { Signal } from './types';
import IndicatorSelectors from './components/IndicatorSelectors';
import BotSignalDisplay, { type BotSignal } from './components/BotSignalDisplay';
import { allIndicators } from './configs/indicatorsConfig';
import BotControls from './components/BotControls';
import BinanceAccountInfoDisplay from './components/BinanceAccountInfoDisplay';
import BinanceOpenOrdersDisplay from './components/BinanceOpenOrdersDisplay';
import BinanceDOM from './components/BinanceDOM'; 
import JournalDisplay from './components/JournalDisplay';

const MIN_CHART_HEIGHT = 200;
const API_BASE_URL = 'http://localhost:8000';

function App() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [selectedSignal, setSelectedSignal] = useState<Signal | null>(null);
  const [selectedTimeframe, setSelectedTimeframe] = useState<string>('5m');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeIndicators, setActiveIndicators] = useState<Record<string, boolean>>(() => {
    const initialState: Record<string, boolean> = {};
    allIndicators.forEach(indicator => { initialState[indicator.id] = false; });
    return initialState;
  });
  
  const [botStatus, setBotStatus] = useState<'stopped' | 'running' | 'unknown'>('unknown');
  const [availableSymbols, setAvailableSymbols] = useState<string[]>([]);
  const [botSignals, setBotSignals] = useState<BotSignal[]>([]);

  const [chartHeight, setChartHeight] = useState(450);
  const [isResizingChart, setIsResizingChart] = useState(false);
  
  const [expandedBotSignals, setExpandedBotSignals] = useState(true);
  const [expandedActionDeck, setExpandedActionDeck] = useState(true);

  const [binanceAccountInfo, setBinanceAccountInfo] = useState<any[]>([]);
  const [binanceOpenOrders, setBinanceOpenOrders] = useState<any[]>([]);

  const innerContentBoxRef = useRef<HTMLDivElement>(null);
  const timeframeIndicatorRef = useRef<HTMLDivElement>(null);

  const fetchBotStatus = useCallback(async () => {
      try {
          const response = await axios.get(`${API_BASE_URL}/api/v1/bot/status`);
          setBotStatus(response.data.status);
      } catch (err) { console.error("Error fetching bot status", err); }
  }, []);

  const fetchAvailableSymbols = useCallback(async () => {
      try {
          const response = await axios.get(`${API_BASE_URL}/api/v1/exchange/symbols`);
          if (response.data.symbols) {
              setAvailableSymbols(response.data.symbols);
          }
      } catch (err) { console.error("Error fetching symbols", err); }
  }, []);

  const fetchSignals = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/signals`); 
      if (Array.isArray(response.data)) {
        setSignals(response.data);
        if (!selectedSignal && response.data.length > 0) {
             setSelectedSignal(response.data[0]);
        }
        const mappedBotSignals: BotSignal[] = response.data.map((s: Signal) => ({
          id: String(s.id), strategy: s.strategy, direction: s.is_short ? 'short' : 'long',
          entryPrice: s.open_rate, stopLoss: s.stop_loss, takeProfit: 0, timestamp: s.open_date,
        }));
        setBotSignals(mappedBotSignals);
        setError(null);
      }
    } catch (err: any) {
      setError(`Failed to fetch signals: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [selectedSignal]);

  const fetchBinanceAccountInfo = useCallback(async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}/api/binance/account_info`);
        setBinanceAccountInfo(response.data);
    } catch (err) { console.error(err); }
  }, []);

  const fetchBinanceOpenOrders = useCallback(async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}/api/binance/open_orders`);
        setBinanceOpenOrders(response.data);
    } catch (err) { console.error(err); }
  }, []);

  useEffect(() => {
    setLoading(true);
    const fetchData = () => {
        fetchSignals(); fetchBotStatus(); fetchAvailableSymbols(); fetchBinanceAccountInfo(); fetchBinanceOpenOrders();
    };
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [fetchSignals, fetchBotStatus, fetchAvailableSymbols, fetchBinanceAccountInfo, fetchBinanceOpenOrders]);

  const handleChartMouseDown = (e: React.MouseEvent) => { setIsResizingChart(true); e.preventDefault(); };
  const handleChartMouseMove = useCallback((e: MouseEvent) => {
    if (!isResizingChart || !innerContentBoxRef.current) return;
    const innerContentRect = innerContentBoxRef.current.getBoundingClientRect();
    const newHeight = e.clientY - (innerContentRect.top + (timeframeIndicatorRef.current?.clientHeight || 0));
    const boundedHeight = Math.max(MIN_CHART_HEIGHT, newHeight);
    setChartHeight(boundedHeight);
  }, [isResizingChart]);

  useEffect(() => {
    if (isResizingChart) {
      document.addEventListener('mousemove', handleChartMouseMove);
      const handleMouseUp = () => setIsResizingChart(false);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
          document.removeEventListener('mousemove', handleChartMouseMove);
          document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isResizingChart, handleChartMouseMove]);

  return (
    <Box sx={{ display: 'flex', height: '100vh', backgroundColor: 'background.default', color: 'text.primary', overflow: 'hidden' }}>
      {/* Left Sidebar: Signals */}
      <Box sx={{ width: '280px', flexShrink: 0, borderRight: '1px solid #333', overflowY: 'auto' }}>
        <SignalList signals={signals} selectedSignal={selectedSignal} onSignalSelect={setSelectedSignal} availableSymbols={availableSymbols} botStatus={botStatus} />
        {loading && signals.length === 0 && availableSymbols.length === 0 && <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}><CircularProgress /></Box>}
        {error && <Alert severity="error">{error}</Alert>}
      </Box>

      {/* Main Content */}
      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflowX: 'hidden' }}>
        <Box sx={{ p: 1, borderBottom: '1px solid #333' }}>
            <BotControls status={botStatus} onStatusRefresh={fetchBotStatus} />
        </Box>

        <Box ref={innerContentBoxRef} sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', p: 1, overflowY: 'auto' }}>
            <Box ref={timeframeIndicatorRef} sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <TimeframeSelector selectedTimeframe={selectedTimeframe} onTimeframeChange={setSelectedTimeframe} />
                <IndicatorSelectors onIndicatorsChange={setActiveIndicators} activeIndicators={activeIndicators} />
            </Box>
            
            <Box sx={{ flexShrink: 0, mb: 1 }}>
                <TradingChart 
                  signal={selectedSignal} 
                  timeframe={selectedTimeframe} 
                  activeIndicators={activeIndicators} 
                  onToggleIndicator={(id) => setActiveIndicators(prev => ({ ...prev, [id]: !prev[id] }))}
                  height={chartHeight}
                />
            </Box>
            
            <Box onMouseDown={handleChartMouseDown} sx={{ height: '4px', cursor: 'ns-resize', backgroundColor: 'divider', '&:hover': { backgroundColor: 'primary.main' }, mb: 1 }} />

            {/* Collapsible Bot Signals Section */}
            <Box sx={{ mt: 1, flexShrink: 0 }}>
                <Box 
                    sx={{ display: 'flex', alignItems: 'center', cursor: 'pointer', backgroundColor: '#1a1a1a', p: 0.5, borderRadius: 1, border: '1px solid #333' }}
                    onClick={() => setExpandedBotSignals(!expandedBotSignals)}
                >
                    <IconButton size="small">
                        {expandedBotSignals ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
                    </IconButton>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold', ml: 1 }}>Bot Signals & Journal</Typography>
                </Box>
                <Collapse in={expandedBotSignals}>
                    <Box sx={{ p: 1 }}>
                        <BotSignalDisplay signals={botSignals} />
                        <JournalDisplay />
                        <BinanceOpenOrdersDisplay openOrders={binanceOpenOrders} />
                    </Box>
                </Collapse>
            </Box>

            {/* Collapsible Action Deck Section */}
            <Box sx={{ mt: 1, flexShrink: 0, mb: 2 }}>
                <Box 
                    sx={{ display: 'flex', alignItems: 'center', cursor: 'pointer', backgroundColor: '#1a1a1a', p: 0.5, borderRadius: 1, border: '1px solid #333' }}
                    onClick={() => setExpandedActionDeck(!expandedActionDeck)}
                >
                    <IconButton size="small">
                        {expandedActionDeck ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
                    </IconButton>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold', ml: 1 }}>Institutional Action Deck</Typography>
                </Box>
                <Collapse in={expandedActionDeck}>
                    <Box sx={{ pt: 1 }}>
                        <ActionDeck signal={selectedSignal} />
                    </Box>
                </Collapse>
            </Box>
        </Box>
      </Box>

      {/* Right Sidebar: Institutional Tools */}
      <Box sx={{ width: '300px', flexShrink: 0, borderLeft: '1px solid #333', display: 'flex', flexDirection: 'column', backgroundColor: '#121212' }}>
        <Box sx={{ p: 1, flexGrow: 1, overflowY: 'auto' }}>
            <BinanceDOM pair={selectedSignal?.pair || 'BTC/USDT'} />
            <Box sx={{ mt: 2 }}>
                <BinanceAccountInfoDisplay accountInfo={binanceAccountInfo} />
            </Box>
        </Box>
      </Box>
    </Box>
  );
}

export default App;
