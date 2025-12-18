import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Box, Typography, Button, TextField, Grid, CircularProgress, Alert, Divider, Paper, MenuItem, Select, FormControl, InputLabel } from '@mui/material';
import type { Signal } from '../types';

interface ActionDeckProps {
  signal: Signal | null;
}

const API_BASE_URL = 'http://localhost:8000';

const ActionDeck = ({ signal }: ActionDeckProps) => {
  const [accountBalance, setAccountBalance] = useState<number>(5000.0);
  const [riskPercent, setRiskPercent] = useState<number>(1.0);
  const [stopLoss, setStopLoss] = useState<number>(0);
  const [takeProfit, setTakeProfit] = useState<number>(0);
  
  // Phase 5: Journaling & Tagging
  const [setupTag, setSetupTag] = useState<string>('');
  const [conviction, setConviction] = useState<string>('Medium');
  
  // Phase 5: Circuit Breaker
  const [dailyPnL, setDailyPnL] = useState<number>(0);
  const [maxDailyLoss, setMaxDailyLoss] = useState<number>(500); // $500 limit
  
  const [amount, setAmount] = useState<number>(10.0);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [executionResult, setExecutionResult] = useState<{ status: 'success' | 'error'; message: string } | null>(null);

  const isCircuitBroken = dailyPnL <= -maxDailyLoss;

  // Fetch real account balance and daily PnL
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [balanceRes, pnlRes] = await Promise.all([
            axios.get(`${API_BASE_URL}/api/binance/account_info`),
            axios.get(`${API_BASE_URL}/api/binance/daily_pnl`)
        ]);
        const usdtBalance = balanceRes.data.find((b: any) => b.asset === 'USDT');
        if (usdtBalance) setAccountBalance(parseFloat(usdtBalance.balance));
        if (pnlRes.data) setDailyPnL(pnlRes.data.daily_pnl);
      } catch (err) {
        console.error("Error fetching institutional data", err);
      }
    };
    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (signal) {
      setStopLoss(signal.stop_loss || signal.open_rate * 0.99);
      setTakeProfit(signal.open_rate * 1.02);
      setExecutionResult(null);
    }
  }, [signal]);

  const riskMetrics = useMemo(() => {
    if (!signal || !stopLoss || stopLoss === signal.open_rate) return null;
    const riskAmount = (accountBalance * riskPercent) / 100;
    const priceRisk = Math.abs(signal.open_rate - stopLoss);
    const recommendedQty = riskAmount / priceRisk;
    const recommendedQuoteAmount = recommendedQty * signal.open_rate;
    const reward = Math.abs(takeProfit - signal.open_rate);
    const rMultiple = reward / priceRisk;
    return { riskAmount, recommendedQuoteAmount, rMultiple };
  }, [signal, accountBalance, riskPercent, stopLoss, takeProfit]);

  useEffect(() => {
    if (riskMetrics) {
      setAmount(Math.max(10, parseFloat(riskMetrics.recommendedQuoteAmount.toFixed(2))));
    }
  }, [riskMetrics]);

  if (!signal) {
    return <Box sx={{ p: 2 }}>Select a signal from the list to enable institutional execution deck.</Box>;
  }

  const handleExecute = async () => {
    if (!setupTag) {
        setExecutionResult({ status: 'error', message: 'MANDATORY: You must select a setup tag to execute. Audit your process.' });
        return;
    }
    
    setIsExecuting(true);
    setExecutionResult(null);
    try {
      const payload = {
        symbol: signal.pair,
        quote_order_qty: amount,
        meta: { setup: setupTag, conviction, r_multiple: riskMetrics?.rMultiple }
      };
      const response = await axios.post(`${API_BASE_URL}/api/binance/market_buy_order`, payload);
      setExecutionResult({ status: 'success', message: `Order [${setupTag}] placed! ID: ${response.data?.order_details?.orderId}` });
    } catch (err: any) {
      setExecutionResult({ status: 'error', message: `Execution failed: ${err.response?.data?.detail || err.message}` });
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <Paper sx={{ p: 2, backgroundColor: '#1e1e1e', border: '1px solid #333', position: 'relative' }}>
      {isCircuitBroken && (
        <Box sx={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', p: 3 }}>
            <Typography variant="h5" color="error">CIRCUIT BREAKER ACTIVE<br/>Daily Loss Limit Exceeded (${dailyPnL})<br/>Execution Locked for Psychology Protection.</Typography>
        </Box>
      )}

      <Typography variant="h6" gutterBottom color="primary" sx={{ display: 'flex', justifyContent: 'space-between' }}>
        Institutional Action Deck: {signal.pair}
        <Typography variant="caption" sx={{ color: dailyPnL >= 0 ? 'success.main' : 'error.main' }}>
            Daily PnL: ${dailyPnL.toFixed(2)} / Limit: -${maxDailyLoss}
        </Typography>
      </Typography>
      
      <Grid container spacing={3}>
        {/* Risk & Process */}
        <Grid item xs={12} md={4}>
          <Typography variant="subtitle2" gutterBottom color="secondary">1. Process & Journaling</Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <FormControl fullWidth size="small">
                <InputLabel>Setup Tag (Mandatory)</InputLabel>
                <Select value={setupTag} label="Setup Tag (Mandatory)" onChange={(e) => setSetupTag(e.target.value)}>
                    <MenuItem value="Delta Divergence">Delta Divergence</MenuItem>
                    <MenuItem value="VWAP Mean Reversion">VWAP Mean Reversion</MenuItem>
                    <MenuItem value="FVG Rebalance">FVG Rebalance</MenuItem>
                    <MenuItem value="Liquidity Sweep">Liquidity Sweep</MenuItem>
                    <MenuItem value="IB Breakout">IB Breakout</MenuItem>
                </Select>
            </FormControl>
            <FormControl fullWidth size="small">
                <InputLabel>Conviction</InputLabel>
                <Select value={conviction} label="Conviction" onChange={(e) => setConviction(e.target.value)}>
                    <MenuItem value="High">High (A+)</MenuItem>
                    <MenuItem value="Medium">Medium (B)</MenuItem>
                    <MenuItem value="Low">Low (C)</MenuItem>
                </Select>
            </FormControl>
            <TextField label="Daily Loss Limit ($)" type="number" size="small" value={maxDailyLoss} onChange={(e) => setMaxDailyLoss(parseFloat(e.target.value))} />
          </Box>
        </Grid>

        {/* Trade Metrics */}
        <Grid item xs={12} md={4}>
          <Typography variant="subtitle2" gutterBottom color="secondary">2. Quantitative Calibration</Typography>
          <Box sx={{ p: 1, border: '1px solid #444', borderRadius: 1 }}>
            <Grid container spacing={1}>
                <Grid item xs={6}><Typography variant="caption">Account Risk %</Typography><TextField type="number" size="small" fullWidth value={riskPercent} onChange={(e) => setRiskPercent(parseFloat(e.target.value))} /></Grid>
                <Grid item xs={6}><Typography variant="caption">R-Multiple</Typography><Typography sx={{ fontWeight: 'bold', color: (riskMetrics?.rMultiple || 0) >= 2 ? 'success.main' : 'warning.main' }}>{riskMetrics?.rMultiple.toFixed(2)}R</Typography></Grid>
            </Grid>
            <Divider sx={{ my: 1 }} />
            <Typography variant="body2">Technical SL: {stopLoss}</Typography>
            <Typography variant="body2">Target TP: {takeProfit}</Typography>
            <Typography variant="body2" sx={{ mt: 1, fontWeight: 'bold' }}>Risk Amount: ${riskMetrics?.riskAmount.toFixed(2)}</Typography>
          </Box>
        </Grid>

        {/* Execution */}
        <Grid item xs={12} md={4}>
          <Typography variant="subtitle2" gutterBottom color="secondary">3. Execution</Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Computed Size (USDT)"
              type="number"
              size="small"
              fullWidth
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value))}
              helperText="Mathematical sizing based on SL"
            />
            <Button
              variant="contained"
              color={(riskMetrics?.rMultiple || 0) >= 2 ? 'primary' : 'warning'}
              size="large"
              fullWidth
              onClick={handleExecute}
              disabled={isExecuting || isCircuitBroken}
              startIcon={isExecuting ? <CircularProgress size={20} color="inherit" /> : null}
            >
              {isExecuting ? 'Executing...' : 'Authorize Institutional Trade'}
            </Button>
          </Box>
        </Grid>
      </Grid>

      {executionResult && (
        <Box mt={2}>
          <Alert severity={executionResult.status} onClose={() => setExecutionResult(null)}>
            {executionResult.message}
          </Alert>
        </Box>
      )}
    </Paper>
  );
};

export default ActionDeck;
