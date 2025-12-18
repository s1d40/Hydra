import { useEffect, useRef, useState, useCallback } from 'react';
import axios from 'axios';
import { Box, Typography, CircularProgress, Alert, Button } from '@mui/material';
import type { Signal } from '../types';
import { createChart, ColorType, CandlestickSeries, LineSeries, HistogramSeries } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, IPriceLine, Time, LogicalRange } from 'lightweight-charts';
import { allIndicators } from '../configs/indicatorsConfig';
import type { IndicatorConfig } from '../configs/indicatorsConfig';

interface TradingChartProps {
  signal: Signal | null;
  timeframe: string;
  activeIndicators: Record<string, boolean>;
  onToggleIndicator?: (indicatorId: string) => void;
  height: number;
}

interface OHLCV {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  delta?: number;
}

interface CVD {
  time: number;
  cvd: number;
}

interface SMCData {
  fvgs: Array<{ type: 'bullish' | 'bearish'; top: number; bottom: number; time: number }>;
  liquidity_pools: Array<{ type: 'eqh' | 'eql'; price: number; time: number }>;
}

const API_BASE_URL = 'http://localhost:8000';

const TradingChart = ({ signal, timeframe, activeIndicators, onToggleIndicator, height }: TradingChartProps) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const cvdContainerRef = useRef<HTMLDivElement>(null);
  const indicatorsContainerRef = useRef<HTMLDivElement>(null);
  
  const chartRef = useRef<IChartApi | null>(null);
  const cvdChartRef = useRef<IChartApi | null>(null);
  const indicatorsChartRef = useRef<IChartApi | null>(null);
  
  const mainSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const cvdSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const indicatorsSyncSeriesRef = useRef<ISeriesApi<'Line'> | null>(null); // Ghost series for alignment
  
  const ibHighSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ibLowSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  
  const fvgSeriesRefs = useRef<ISeriesApi<'Line'>[]>([]);
  const poolPriceLines = useRef<IPriceLine[]>([]);
  
  const indicatorSeriesRefs = useRef<Record<string, any>>({});
  const wsRef = useRef<WebSocket | null>(null);
  const allHistoricalDataRef = useRef<OHLCV[]>([]);
  const cvdDataRef = useRef<any[]>([]);
  const smcDataRef = useRef<SMCData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCvd, setShowCvd] = useState(true);

  const hasNonOverlayIndicators = Object.entries(activeIndicators).some(([id, active]) => {
      const config = allIndicators.find(i => i.id === id);
      return active && config && !config.isOverlay;
  });

  const calculateIB = (data: OHLCV[]) => {
    if (data.length < 1) return null;
    const firstCandleTime = data[0].time;
    const sessionStart = new Date(firstCandleTime * 1000);
    sessionStart.setUTCHours(0, 0, 0, 0);
    const sessionStartTime = Math.floor(sessionStart.getTime() / 1000);
    const ibEndTime = sessionStartTime + 3600;
    const ibCandles = data.filter(d => d.time >= sessionStartTime && d.time < ibEndTime);
    if (ibCandles.length === 0) return null;
    const high = Math.max(...ibCandles.map(c => c.high));
    const low = Math.min(...ibCandles.map(c => c.low));
    return { high, low, sessionStartTime };
  };

  const filterNaN = (data: any) => {
      if (Array.isArray(data)) {
          return data.filter(d => d && typeof d.value === 'number' && !isNaN(d.value));
      }
      return data;
  };

  const manageSeries = useCallback((indicator: IndicatorConfig, allData: OHLCV[], currentActiveIndicators: Record<string, boolean>) => {
      const targetChart = indicator.isOverlay ? chartRef.current : indicatorsChartRef.current;
      if (!targetChart || !mainSeriesRef.current) return;
      
      if (indicator.id === 'smc') {
          const isSMCActive = currentActiveIndicators['smc'];
          // eslint-disable-next-line no-empty
          poolPriceLines.current.forEach(line => { try { mainSeriesRef.current?.removePriceLine(line); } catch(e) {} });
          poolPriceLines.current = [];
          // eslint-disable-next-line no-empty
          fvgSeriesRefs.current.forEach(s => { try { if (s && chartRef.current) chartRef.current.removeSeries(s); } catch(e) {} });
          fvgSeriesRefs.current = [];

          if (isSMCActive && smcDataRef.current) {
              const smc = smcDataRef.current;
              smc.liquidity_pools.forEach(pool => {
                  const line = mainSeriesRef.current?.createPriceLine({
                      price: pool.price, color: pool.type === 'eqh' ? '#ef5350' : '#26a69a',
                      lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: pool.type.toUpperCase()
                  });
                  if (line) poolPriceLines.current.push(line);
              });

              smc.fvgs.forEach((fvg) => {
                  if (!chartRef.current) return;
                  const sTop = chartRef.current.addSeries(LineSeries, { color: fvg.type === 'bullish' ? 'rgba(38, 166, 154, 0.3)' : 'rgba(239, 83, 80, 0.3)', lineWidth: 1, lastValueVisible: false, priceLineVisible: false });
                  const sBot = chartRef.current.addSeries(LineSeries, { color: fvg.type === 'bullish' ? 'rgba(38, 166, 154, 0.3)' : 'rgba(239, 83, 80, 0.3)', lineWidth: 1, lastValueVisible: false, priceLineVisible: false });
                  if (sTop && sBot) {
                      sTop.setData([{ time: fvg.time as Time, value: fvg.top }, { time: (fvg.time + 3600) as Time, value: fvg.top }]);
                      sBot.setData([{ time: fvg.time as Time, value: fvg.bottom }, { time: (fvg.time + 3600) as Time, value: fvg.bottom }]);
                      fvgSeriesRefs.current.push(sTop, sBot);
                  }
              });
          }
          return;
      }

      const isIndicatorActive = currentActiveIndicators[indicator.id];
      if (!indicatorSeriesRefs.current[indicator.id]) {
          indicatorSeriesRefs.current[indicator.id] = { current: null };
      }
      const indRef = indicatorSeriesRefs.current[indicator.id];

      if (isIndicatorActive && allData.length > 0) {
        try {
            const args = [allData, ...indicator.parameters.map(p => p.defaultValue)];
            const calculatedData: any = indicator.calcFunction(...args);
            
            if (indicator.plotType === 'bands') {
                 if (!indRef.current) {
                     const baseColor = (indicator.plotOptions.color as string) || '#2962FF';
                     const upper = targetChart.addSeries(LineSeries, { ...indicator.plotOptions, color: baseColor, lineWidth: 1, title: `${indicator.name} Upper`, priceLineVisible: false, lastValueVisible: false });
                     const middle = targetChart.addSeries(LineSeries, { ...indicator.plotOptions, color: '#FF0000', lineWidth: 1, title: `${indicator.name} Middle`, priceLineVisible: false, lastValueVisible: false });
                     const lower = targetChart.addSeries(LineSeries, { ...indicator.plotOptions, color: baseColor, lineWidth: 1, title: `${indicator.name} Lower`, priceLineVisible: false, lastValueVisible: false });
                     indRef.current = { upper, middle, lower };
                 }
                 indRef.current.upper?.setData(filterNaN(calculatedData.upper));
                 indRef.current.middle?.setData(filterNaN(calculatedData.middle));
                 indRef.current.lower?.setData(filterNaN(calculatedData.lower));
            } else if (indicator.plotType === 'vwap') {
                 if (!indRef.current) {
                     const vwap = targetChart.addSeries(LineSeries, { color: '#FF00FF', lineWidth: 2, title: 'VWAP', priceLineVisible: false, lastValueVisible: false });
                     const u1 = targetChart.addSeries(LineSeries, { color: 'rgba(255, 0, 255, 0.5)', lineWidth: 1, lineStyle: 2, title: 'VWAP +1SD', priceLineVisible: false, lastValueVisible: false });
                     const l1 = targetChart.addSeries(LineSeries, { color: 'rgba(255, 0, 255, 0.5)', lineWidth: 1, lineStyle: 2, title: 'VWAP -1SD', priceLineVisible: false, lastValueVisible: false });
                     const u2 = targetChart.addSeries(LineSeries, { color: 'rgba(255, 0, 255, 0.3)', lineWidth: 1, lineStyle: 2, title: 'VWAP +2SD', priceLineVisible: false, lastValueVisible: false });
                     const l2 = targetChart.addSeries(LineSeries, { color: 'rgba(255, 0, 255, 0.3)', lineWidth: 1, lineStyle: 2, title: 'VWAP -2SD', priceLineVisible: false, lastValueVisible: false });
                     const u3 = targetChart.addSeries(LineSeries, { color: 'rgba(255, 0, 255, 0.1)', lineWidth: 1, lineStyle: 2, title: 'VWAP +3SD', priceLineVisible: false, lastValueVisible: false });
                     const l3 = targetChart.addSeries(LineSeries, { color: 'rgba(255, 0, 255, 0.1)', lineWidth: 1, lineStyle: 2, title: 'VWAP -3SD', priceLineVisible: false, lastValueVisible: false });
                     indRef.current = { vwap, u1, l1, u2, l2, u3, l3 };
                 }
                 indRef.current.vwap?.setData(filterNaN(calculatedData.vwap));
                 indRef.current.u1?.setData(filterNaN(calculatedData.upper1));
                 indRef.current.l1?.setData(filterNaN(calculatedData.lower1));
                 indRef.current.u2?.setData(filterNaN(calculatedData.upper2));
                 indRef.current.l2?.setData(filterNaN(calculatedData.lower2));
                 indRef.current.u3?.setData(filterNaN(calculatedData.upper3));
                 indRef.current.l3?.setData(filterNaN(calculatedData.lower3));
            } else if (indicator.plotType === 'composite') {
                 if (!indRef.current) {
                     const e20 = targetChart.addSeries(LineSeries, { color: '#00FF00', lineWidth: 2, title: 'EMA 20', priceLineVisible: false, lastValueVisible: false });
                     const e50 = targetChart.addSeries(LineSeries, { color: '#FFD700', lineWidth: 2, title: 'EMA 50', priceLineVisible: false, lastValueVisible: false });
                     const e200 = targetChart.addSeries(LineSeries, { color: '#FF0000', lineWidth: 3, title: 'EMA 200', priceLineVisible: false, lastValueVisible: false });
                     const kcU = targetChart.addSeries(LineSeries, { color: 'rgba(33, 177, 144, 0.4)', lineWidth: 1, title: 'Keltner Upper', priceLineVisible: false, lastValueVisible: false });
                     const kcL = targetChart.addSeries(LineSeries, { color: 'rgba(33, 177, 144, 0.4)', lineWidth: 1, title: 'Keltner Lower', priceLineVisible: false, lastValueVisible: false });
                     indRef.current = { e20, e50, e200, kcU, kcL };
                 }
                 indRef.current.e20?.setData(filterNaN(calculatedData.ema20));
                 indRef.current.e50?.setData(filterNaN(calculatedData.ema50));
                 indRef.current.e200?.setData(filterNaN(calculatedData.ema200));
                 indRef.current.kcU?.setData(filterNaN(calculatedData.kcUpper));
                 indRef.current.kcL?.setData(filterNaN(calculatedData.kcLower));
            } else if (indicator.plotType === 'macd') {
                 if (!indRef.current) {
                     const macd = targetChart.addSeries(LineSeries, { color: '#2962FF', lineWidth: 2, title: 'MACD', priceLineVisible: false, lastValueVisible: false });
                     const signal = targetChart.addSeries(LineSeries, { color: '#FF6D00', lineWidth: 2, title: 'Signal', priceLineVisible: false, lastValueVisible: false });
                     const hist = targetChart.addSeries(HistogramSeries, { color: '#26a69a', title: 'Histogram', priceLineVisible: false, lastValueVisible: false });
                     indRef.current = { macd, signal, hist };
                 }
                 indRef.current.macd?.setData(filterNaN(calculatedData.macdLine));
                 indRef.current.signal?.setData(filterNaN(calculatedData.signalLine));
                 
                 // Enhanced MACD Histogram Coloring
                 const histData = calculatedData.histogram.filter((d: any) => d && !isNaN(d.value)).map((d: any, i: number, arr: any[]) => {
                     const val = d.value;
                     const prevVal = i > 0 ? arr[i-1].value : 0;
                     let color = '#26a69a'; // Default green
                     
                     if (val >= 0) {
                         color = val >= prevVal ? '#26a69a' : '#b2dfdb'; // Strong green vs Light green
                     } else {
                         color = val <= prevVal ? '#ef5350' : '#ffcdd2'; // Strong red vs Light red
                     }
                     return { ...d, color };
                 });
                 indRef.current.hist?.setData(histData);
            } else {
                if (!indRef.current) {
                  indRef.current = targetChart.addSeries(LineSeries, { ...indicator.plotOptions, priceLineVisible: false, lastValueVisible: false });
                }
                indRef.current.setData(filterNaN(calculatedData));
            }
        } catch (e) { console.error(`Error calculating indicator ${indicator.id}:`, e); }
      } else {
        if (indRef.current) {
          try {
            if (typeof indRef.current === 'object' && !indRef.current.setData) {
                Object.values(indRef.current).forEach((s: any) => { if (s) targetChart.removeSeries(s); });
            } else { targetChart.removeSeries(indRef.current); }
          } catch (e) { console.warn('Failed to remove indicator series', e); }
          indRef.current = null;
        }
      }
  }, []); // Dependencies are Refs, stable

  // Initial Chart Setup (One-time or when visibility logic changes structural needs)
  useEffect(() => {
    console.log("Initializing stable charts...");
    if (!chartContainerRef.current) return;

    const commonOptions = {
      layout: { background: { type: ColorType.Solid, color: '#1e1e1e' }, textColor: '#e0e0e0' },
      grid: { vertLines: { color: '#2B2B43' }, horzLines: { color: '#2B2B43' } },
      timeScale: { 
          timeVisible: true, 
          borderColor: '#2B2B43',
          rightBarStaysOnScroll: true,
      },
      rightPriceScale: { borderColor: '#2B2B43' },
    };

    try {
        const chart = createChart(chartContainerRef.current, { ...commonOptions, width: chartContainerRef.current.clientWidth, height });
        mainSeriesRef.current = chart.addSeries(CandlestickSeries, { upColor: '#26a69a', downColor: '#ef5350', borderVisible: false, wickVisible: true, wickUpColor: '#26a69a', wickDownColor: '#ef5350', priceLineVisible: false, lastValueVisible: false });
        
        // Add Volume Series to the main chart
        volumeSeriesRef.current = chart.addSeries(HistogramSeries, {
            color: '#26a69a',
            priceFormat: { type: 'volume' },
            priceScaleId: 'volume',
            lastValueVisible: false,
            priceLineVisible: false,
        });
        chart.priceScale('volume').applyOptions({
            scaleMargins: { top: 0.8, bottom: 0 },
            visible: false,
        });

        ibHighSeriesRef.current = chart.addSeries(LineSeries, { color: '#FFD700', lineWidth: 1, lineStyle: 2, title: 'IB High', priceLineVisible: false, lastValueVisible: false });
        ibLowSeriesRef.current = chart.addSeries(LineSeries, { color: '#FFD700', lineWidth: 1, lineStyle: 2, title: 'IB Low', priceLineVisible: false, lastValueVisible: false });
        chartRef.current = chart;

        const activeCharts = [chart];
        
        if (cvdContainerRef.current) {
            const cvdChart = createChart(cvdContainerRef.current, { ...commonOptions, width: cvdContainerRef.current.clientWidth, height: 150 });
            cvdSeriesRef.current = cvdChart.addSeries(LineSeries, { color: '#2962FF', lineWidth: 2, title: 'CVD', priceLineVisible: false, lastValueVisible: false });
            cvdChartRef.current = cvdChart;
            activeCharts.push(cvdChart);
        }

        if (indicatorsContainerRef.current) {
            const indicatorsChart = createChart(indicatorsContainerRef.current, { ...commonOptions, width: indicatorsContainerRef.current.clientWidth, height: 150 });
            
            // Add a Ghost Series for Alignment
            const syncSeries = indicatorsChart.addSeries(LineSeries, {
                color: 'rgba(0, 0, 0, 0)',
                priceScaleId: 'sync-scale', // Use a separate scale so it doesn't affect indicator scaling
                lastValueVisible: false,
                priceLineVisible: false,
                crosshairMarkerVisible: false,
                lineWidth: 1
            });
            // Hide the sync scale
            indicatorsChart.priceScale('sync-scale').applyOptions({ visible: false });
            indicatorsSyncSeriesRef.current = syncSeries;
            
            indicatorsChartRef.current = indicatorsChart;
            activeCharts.push(indicatorsChart);
        }

        // Restore Data if available
        if (allHistoricalDataRef.current.length > 0) {
            mainSeriesRef.current.setData(allHistoricalDataRef.current);
            volumeSeriesRef.current?.setData(allHistoricalDataRef.current.map(d => ({
                time: d.time as Time,
                value: d.volume,
                color: d.close >= d.open ? 'rgba(38, 166, 154, 0.5)' : 'rgba(239, 83, 80, 0.5)'
            })));

            const ib = calculateIB(allHistoricalDataRef.current);
            if (ib) {
                const ibData = allHistoricalDataRef.current.filter(d => d.time >= ib.sessionStartTime);
                ibHighSeriesRef.current?.setData(ibData.map(d => ({ time: d.time as Time, value: ib.high })));
                ibLowSeriesRef.current?.setData(ibData.map(d => ({ time: d.time as Time, value: ib.low })));
            }
            
            // Restore sync series
            if (indicatorsSyncSeriesRef.current) {
                indicatorsSyncSeriesRef.current.setData(allHistoricalDataRef.current.map(d => ({ time: d.time as Time, value: d.close })));
            }
        }
        
        if (cvdDataRef.current.length > 0 && cvdSeriesRef.current) {
             cvdSeriesRef.current.setData(cvdDataRef.current);
        }

        // Restore active indicators
        indicatorSeriesRefs.current = {}; 
        allIndicators.forEach(indicator => manageSeries(indicator, allHistoricalDataRef.current, activeIndicators));

        // Synchronization logic
        let isSyncing = false;
        activeCharts.forEach(c => {
            c.timeScale().subscribeVisibleLogicalRangeChange((range) => {
                if (isSyncing || !range) return;
                isSyncing = true;
                activeCharts.forEach(other => {
                    if (other !== c) {
                        // eslint-disable-next-line no-empty
                        try { other.timeScale().setVisibleLogicalRange(range); } catch (e) {}
                    }
                });
                isSyncing = false;
            });
        });

        const resizeObserver = new ResizeObserver(() => {
          if (chartRef.current && chartContainerRef.current) chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth, height });
          if (cvdChartRef.current && cvdContainerRef.current) cvdChartRef.current.applyOptions({ width: cvdContainerRef.current.clientWidth });
          if (indicatorsChartRef.current && indicatorsContainerRef.current) indicatorsChartRef.current.applyOptions({ width: indicatorsContainerRef.current.clientWidth });
        });
        resizeObserver.observe(chartContainerRef.current);

        return () => {
          resizeObserver.disconnect();
          // eslint-disable-next-line no-empty
          activeCharts.forEach(c => { try { c.remove(); } catch(e) {} });
          chartRef.current = null; cvdChartRef.current = null; indicatorsChartRef.current = null;
        };
    } catch (err) { console.error("Stable chart init error:", err); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCvd, hasNonOverlayIndicators]); 

  // Core Data & WebSocket Controller
  useEffect(() => {
    let isMounted = true;
    const currentPair = signal ? signal.pair : 'BTC/USDT';
    const pairSlug = currentPair.replace('/', '-');
    const wsUrl = `ws://localhost:8000/ws/ohlcv/${pairSlug}/${timeframe}`;
    
    // Clear old data immediately on switch
    setLoading(true);
    setError(null);
    if (mainSeriesRef.current) mainSeriesRef.current.setData([]);
    if (volumeSeriesRef.current) volumeSeriesRef.current.setData([]);
    if (cvdSeriesRef.current) cvdSeriesRef.current.setData([]);
    if (indicatorsSyncSeriesRef.current) indicatorsSyncSeriesRef.current.setData([]); // Clear sync series
    
    allHistoricalDataRef.current = [];
    cvdDataRef.current = [];
    smcDataRef.current = null;

    const fetchData = async () => {
      try {
        console.log(`[TradingChart] Fetching OHLCV for ${pairSlug}...`);
        // 1. Fetch Critical Data (OHLCV)
        const ohlcvRes = await axios.get<OHLCV[]>(`${API_BASE_URL}/api/v1/ohlcv/${pairSlug}/${timeframe}`, { timeout: 5000 });
        console.log(`[TradingChart] OHLCV fetched. Rows: ${ohlcvRes.data.length}`);
        
        if (!isMounted) return;

        if (ohlcvRes.data && ohlcvRes.data.length > 0) {
          const uniqueData = Array.from(new Map(ohlcvRes.data.map(item => [item.time, item])).values()).sort((a, b) => a.time - b.time);
          allHistoricalDataRef.current = uniqueData;
          if (mainSeriesRef.current) mainSeriesRef.current.setData(uniqueData);
          
          if (volumeSeriesRef.current) {
              volumeSeriesRef.current.setData(uniqueData.map(d => ({
                  time: d.time as Time,
                  value: d.volume,
                  color: d.close >= d.open ? 'rgba(38, 166, 154, 0.5)' : 'rgba(239, 83, 80, 0.5)'
              })));
          }

          // Populate Sync Series with full data to align timelines
          if (indicatorsSyncSeriesRef.current) {
              indicatorsSyncSeriesRef.current.setData(uniqueData.map(d => ({ time: d.time as Time, value: d.close })));
          }

          // Auto-fit logic
          const timeScale = chartRef.current?.timeScale();
          if (timeScale) {
              const barsToShow = Math.min(uniqueData.length, 150);
              timeScale.setVisibleLogicalRange({ from: uniqueData.length - barsToShow, to: uniqueData.length + 5 } as any);
          }
          
          const ib = calculateIB(uniqueData);
          if (ib) {
            const ibData = uniqueData.filter(d => d.time >= ib.sessionStartTime);
            ibHighSeriesRef.current?.setData(ibData.map(d => ({ time: d.time as Time, value: ib.high })));
            ibLowSeriesRef.current?.setData(ibData.map(d => ({ time: d.time as Time, value: ib.low })));
          }
        } else {
             console.warn("[TradingChart] OHLCV data is empty.");
        }
      } catch (err) { 
          console.error("OHLCV Data Load Error:", err);
          if (isMounted) setError('Failed to load chart data (Timeout/Error).'); 
      }

      // 2. Fetch Auxiliary Data (CVD, SMC) - Failures here shouldn't break the chart
      if (isMounted) {
          try {
            const results = await Promise.allSettled([
              axios.get<CVD[]>(`${API_BASE_URL}/api/v1/cvd/${pairSlug}/${timeframe}`, { timeout: 5000 }),
              axios.get<SMCData>(`${API_BASE_URL}/api/v1/smc/${pairSlug}/${timeframe}`, { timeout: 5000 })
            ]);

            const cvdRes = results[0];
            const smcRes = results[1];

            if (cvdRes.status === 'fulfilled' && cvdRes.value.data.length > 0) {
              const uniqueCvd = Array.from(new Map(cvdRes.value.data.map(item => [item.time, item])).values()).sort((a, b) => a.time - b.time);
              const formattedCvd = uniqueCvd.map(d => ({ time: d.time as Time, value: d.cvd }));
              cvdDataRef.current = formattedCvd;
              if (cvdSeriesRef.current) {
                cvdSeriesRef.current.setData(formattedCvd);
              }
            }

            if (smcRes.status === 'fulfilled') {
                smcDataRef.current = smcRes.value.data;
            }
          } catch (e) {
              console.warn("Auxiliary data error", e);
          }
      }

      // 3. Finalize
      if (isMounted) {
          allIndicators.forEach(indicator => manageSeries(indicator, allHistoricalDataRef.current, activeIndicators));
          setLoading(false);
      }
    };

    fetchData();

    // WS connection with debounce
    const wsTimeout = setTimeout(() => {
        if (!isMounted) return;
        if (wsRef.current) wsRef.current.close();
        
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;
        ws.onmessage = (event) => {
          if (!isMounted) return;
          try {
              const message = JSON.parse(event.data);
              if (message.type === 'new' || message.type === 'update') {
                const newCandle: OHLCV = message.data;
                if (mainSeriesRef.current) mainSeriesRef.current.update(newCandle);
                
                if (volumeSeriesRef.current) {
                    volumeSeriesRef.current.update({
                        time: newCandle.time as Time,
                        value: newCandle.volume,
                        color: newCandle.close >= newCandle.open ? 'rgba(38, 166, 154, 0.5)' : 'rgba(239, 83, 80, 0.5)'
                    });
                }

                // Update Sync Series
                if (indicatorsSyncSeriesRef.current) {
                    indicatorsSyncSeriesRef.current.update({ time: newCandle.time as Time, value: newCandle.close });
                }

                // Update history ref for indicator calculations safely
                const data = allHistoricalDataRef.current; // direct reference
                const lastIdx = data.length - 1;
                if (lastIdx >= 0 && data[lastIdx].time === newCandle.time) {
                    data[lastIdx] = newCandle;
                } else {
                    data.push(newCandle);
                }
                // allHistoricalDataRef is already updated because we mutated the array it points to, 
                // or we pushed to it. If we replaced the array, we'd need to reassign.
                // Mutating is fine here as long as we don't depend on immutability for React state (which we don't for this ref).
              }
          } catch(e) {}
        };
    }, 500);
    
    return () => { isMounted = false; clearTimeout(wsTimeout); if (wsRef.current) wsRef.current.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signal?.pair, timeframe]);

  // Handle Dynamic Indicator Toggling without Chart Rebuild
  useEffect(() => {
      if (!loading && allHistoricalDataRef.current.length > 0) {
          allIndicators.forEach(indicator => manageSeries(indicator, allHistoricalDataRef.current, activeIndicators));
      }
  }, [activeIndicators, loading, manageSeries]);
  
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="h6">{signal ? `${signal.pair} - ${timeframe}` : 'Trading View'}</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
              <Button size="small" variant={showCvd ? "contained" : "outlined"} onClick={() => setShowCvd(!showCvd)} sx={{ minWidth: '50px', height: '24px', fontSize: '0.6rem' }}>CVD</Button>
              {['macd', 'rsi', 'adx'].map(id => (
                  <Button 
                    key={id} size="small" 
                    variant={activeIndicators[id] ? "contained" : "outlined"} 
                    onClick={() => onToggleIndicator?.(id)}
                    sx={{ minWidth: '50px', height: '24px', fontSize: '0.6rem' }}
                  >
                    {id.toUpperCase()}
                  </Button>
              ))}
          </Box>
      </Box>
      <Box sx={{ flexGrow: 1, position: 'relative', display: 'flex', flexDirection: 'column' }}>
        <Box ref={chartContainerRef} sx={{ width: '100%', height: height }} />
        
        {showCvd && (
            <Box sx={{ height: '150px', width: '100%', mt: 1, position: 'relative', borderTop: '1px solid #333' }}>
                <Box ref={cvdContainerRef} sx={{ width: '100%', height: 150 }} />
                <Typography variant="caption" sx={{ position: 'absolute', top: 5, left: 10, color: 'rgba(255,255,255,0.5)', pointerEvents: 'none' }}>CVD</Typography>
            </Box>
        )}
        
        {hasNonOverlayIndicators && (
            <Box sx={{ height: '150px', width: '100%', mt: 1, position: 'relative', borderTop: '1px solid #333' }}>
                <Box ref={indicatorsContainerRef} sx={{ width: '100%', height: 150 }} />
                <Typography variant="caption" sx={{ position: 'absolute', top: 5, left: 10, color: 'rgba(255,255,255,0.5)', pointerEvents: 'none' }}>INDICATORS</Typography>
            </Box>
        )}

        {loading && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(30,30,30,0.7)', zIndex: 10 }}>
                <CircularProgress size={30} />
            </Box>
        )}
        {error && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(30,30,30,0.7)', zIndex: 10 }}>
                <Alert severity="warning" variant="filled" sx={{ py: 0 }}>{error}</Alert>
            </Box>
        )}
      </Box>
    </Box>
  );
};

export default TradingChart;