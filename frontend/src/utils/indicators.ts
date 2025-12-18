import type { CandlestickData, SeriesMarker, Time } from 'lightweight-charts';

export interface ExtendedCandlestickData extends CandlestickData {
  volume?: number;
}

// Helper function to calculate Exponential Moving Average (EMA)
export const calculateEMA = (data: ExtendedCandlestickData[], period: number): { time: Time; value: number }[] => {
  if (data.length < period) return []; // Ensure enough data for the initial period

  const emaData: { time: Time; value: number }[] = [];
  const multiplier = 2 / (period + 1);

  // Calculate initial SMA for the first 'period' data points
  let initialSum = 0;
  for (let i = 0; i < period; i++) {
    initialSum += data[i].close;
  }
  let ema = initialSum / period;
  emaData.push({ time: data[period - 1].time, value: ema });

  // Calculate EMA for subsequent data points
  for (let i = period; i < data.length; i++) {
    ema = (data[i].close - ema) * multiplier + ema;
    emaData.push({ time: data[i].time, value: ema });
  }
  return emaData;
};


// Helper function to calculate Simple Moving Average (SMA)
export const calculateSMA = (data: ExtendedCandlestickData[], period: number): { time: Time; value: number }[] => {
  const smaData: { time: Time; value: number }[] = [];
  if (data.length < period) return smaData;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i].close;
  }
  smaData.push({ time: data[period - 1].time, value: sum / period });

  for (let i = period; i < data.length; i++) {
    sum = sum - data[i - period].close + data[i].close;
    smaData.push({ time: data[i].time, value: sum / period });
  }
  return smaData;
};

// Helper function to calculate VWAP
export const calculateVWAP = (data: ExtendedCandlestickData[]): { time: Time; value: number }[] => {
  if (data.length === 0) return [];

  const vwapData: { time: Time; value: number }[] = [];
  let cumulativePV = 0;
  let cumulativeV = 0;
  let lastSessionDate = '';

  for (const candle of data) {
    const date = new Date((candle.time as number) * 1000);
    const sessionDate = date.toISOString().split('T')[0];

    // Reset sums at the start of a new day (UTC session)
    if (sessionDate !== lastSessionDate) {
      cumulativePV = 0;
      cumulativeV = 0;
      lastSessionDate = sessionDate;
    }

    const typicalPrice = (candle.high + candle.low + candle.close) / 3;
    const volume = candle.volume || 0;

    cumulativePV += typicalPrice * volume;
    cumulativeV += volume;

    if (cumulativeV > 0) {
      vwapData.push({ time: candle.time, value: cumulativePV / cumulativeV });
    }
  }

  return vwapData;
};

// Helper function to calculate High-Low-Close / 3 (HLC3)
export const calculateHLC3 = (data: ExtendedCandlestickData[]): { time: Time; value: number }[] => {
  return data.map(d => ({
    time: d.time,
    value: (d.high + d.low + d.close) / 3
  }));
};

// Helper function to calculate True Range (TR)
export const calculateTR = (data: ExtendedCandlestickData[]): { time: Time; value: number }[] => {
  const trData: { time: Time; value: number }[] = [];
  if (data.length === 0) return trData;

  trData.push({ time: data[0].time, value: data[0].high - data[0].low }); // First TR

  for (let i = 1; i < data.length; i++) {
    const highLow = data[i].high - data[i].low;
    const highPrevClose = Math.abs(data[i].high - data[i - 1].close);
    const lowPrevClose = Math.abs(data[i].low - data[i - 1].close);
    trData.push({ time: data[i].time, value: Math.max(highLow, highPrevClose, lowPrevClose) });
  }
  return trData;
};

// Helper function to calculate Relative Moving Average (RMA) - often used for ATR
export const calculateRMA = (data: { time: Time; value: number }[], period: number): { time: Time; value: number }[] => {
  if (data.length === 0) return [];

  const rmaData: { time: Time; value: number }[] = [];
  let rma = 0;

  // Initial SMA for the first period
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i].value;
  }
  rma = sum / period;
  rmaData.push({ time: data[period - 1].time, value: rma });

  // Subsequent RMA
  for (let i = period; i < data.length; i++) {
    rma = (data[i].value * (period - 1) + rma) / period;
    // Alternative formula: rma = (data[i].value - rma) / period + rma;
    rmaData.push({ time: data[i].time, value: rma });
  }
  return rmaData;
};

// Helper function to calculate Stochastic Oscillator (%K)
export const calculateStochasticK = (data: ExtendedCandlestickData[], period: number): { time: Time; value: number }[] => {
  const stochKData: { time: Time; value: number }[] = [];
  if (data.length < period) return stochKData;

  for (let i = period - 1; i < data.length; i++) {
    const lookbackData = data.slice(i - period + 1, i + 1);
    const highestHigh = Math.max(...lookbackData.map(d => d.high));
    const lowestLow = Math.min(...lookbackData.map(d => d.low));
    
    if (highestHigh === lowestLow) {
      stochKData.push({ time: data[i].time, value: 0 }); // Avoid division by zero, or handle as per specific rule
    } else {
      const k = ((data[i].close - lowestLow) / (highestHigh - lowestLow)) * 100;
      stochKData.push({ time: data[i].time, value: k });
    }
  }
  return stochKData;
};

// Helper function to calculate Stochastic Oscillator (%D) - SMA of %K
export const calculateStochasticD = (stochKData: { time: Time; value: number }[], smooth: number): { time: Time; value: number }[] => {
  if (stochKData.length < smooth) return [];

  const stochDData: { time: Time; value: number }[] = [];
  let sum = 0;

  for (let i = 0; i < smooth; i++) {
    sum += stochKData[i].value;
  }
  stochDData.push({ time: stochKData[smooth - 1].time, value: sum / smooth });

  for (let i = smooth; i < stochKData.length; i++) {
    sum = sum - stochKData[i - smooth].value + stochKData[i].value;
    stochDData.push({ time: stochKData[i].time, value: sum / smooth });
  }
  return stochDData;
};

// Helper to calculate ATR
export const calculateATR = (data: ExtendedCandlestickData[], period: number): { time: Time; value: number }[] => {
  const tr = calculateTR(data);
  return calculateRMA(tr, period);
};

// Helper function to calculate RSI
export const calculateRSI = (data: ExtendedCandlestickData[], period: number = 14): { time: Time; value: number }[] => {
  if (data.length <= period) return [];
  const rsiData: { time: Time; value: number }[] = [];
  
  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = data[i].close - data[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;
  
  const firstRS = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
  rsiData.push({ time: data[period].time, value: firstRS });

  for (let i = period + 1; i < data.length; i++) {
    const diff = data[i].close - data[i - 1].close;
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    const rs = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
    rsiData.push({ time: data[i].time, value: rs });
  }
  return rsiData;
};

// Helper function to calculate MACD
export const calculateMACD = (data: ExtendedCandlestickData[], fast: number = 12, slow: number = 26, signal: number = 9) => {
  const fastEMA = calculateEMA(data, fast);
  const slowEMA = calculateEMA(data, slow);
  
  const macdLine: { time: Time; value: number }[] = [];
  const slowMap = new Map(slowEMA.map(d => [d.time, d.value]));

  fastEMA.forEach(f => {
    const sVal = slowMap.get(f.time);
    if (sVal !== undefined) {
      macdLine.push({ time: f.time, value: f.value - sVal });
    }
  });

  const signalLine = calculateEMA(macdLine as any, signal);
  const signalMap = new Map(signalLine.map(d => [d.time, d.value]));
  
  const histogram: { time: Time; value: number }[] = [];
  macdLine.forEach(m => {
    const sVal = signalMap.get(m.time);
    if (sVal !== undefined) {
      histogram.push({ time: m.time, value: m.value - sVal });
    }
  });

  return { macdLine, signalLine, histogram };
};

// Helper function to calculate ADX
export const calculateADX = (data: ExtendedCandlestickData[], period: number = 14) => {
  if (data.length <= period * 2) return [];
  
  const adxData: { time: Time; value: number }[] = [];
  const plusDM: { time: Time; value: number }[] = [];
  const minusDM: { time: Time; value: number }[] = [];
  const tr = calculateTR(data);

  for (let i = 1; i < data.length; i++) {
    const upMove = data[i].high - data[i - 1].high;
    const downMove = data[i - 1].low - data[i].low;
    
    let pDM = 0;
    let mDM = 0;

    if (upMove > downMove && upMove > 0) pDM = upMove;
    if (downMove > upMove && downMove > 0) mDM = downMove;

    plusDM.push({ time: data[i].time, value: pDM });
    minusDM.push({ time: data[i].time, value: mDM });
  }

  const smoothTR = calculateRMA(tr, period);
  const smoothPlusDM = calculateRMA(plusDM, period);
  const smoothMinusDM = calculateRMA(minusDM, period);

  const trMap = new Map(smoothTR.map(d => [d.time, d.value]));
  const pdmMap = new Map(smoothPlusDM.map(d => [d.time, d.value]));
  const mdmMap = new Map(smoothMinusDM.map(d => [d.time, d.value]));

  const dx: { time: Time; value: number }[] = [];
  smoothTR.forEach(t => {
    const p = pdmMap.get(t.time);
    const m = mdmMap.get(t.time);
    if (p !== undefined && m !== undefined && t.value !== 0) {
      const plusDI = (p / t.value) * 100;
      const minusDI = (m / t.value) * 100;
      const dxVal = (Math.abs(plusDI - minusDI) / (plusDI + minusDI)) * 100;
      dx.push({ time: t.time, value: dxVal });
    }
  });

  return calculateRMA(dx, period);
};

// Helper to calculate Keltner Channels
export const calculateKeltnerChannels = (data: ExtendedCandlestickData[], period: number = 20, multiplier: number = 2.0, atrPeriod: number = 10): { upper: { time: Time; value: number }[], middle: { time: Time; value: number }[], lower: { time: Time; value: number }[] } => {
  const emaMiddle = calculateEMA(data, period);
  const atrData = calculateATR(data, atrPeriod);

  const upper: { time: Time; value: number }[] = [];
  const middle: { time: Time; value: number }[] = [];
  const lower: { time: Time; value: number }[] = [];

  const emaMap = new Map(emaMiddle.map(i => [i.time, i.value]));
  const atrMap = new Map(atrData.map(i => [i.time, i.value]));

  for (const point of data) {
      const t = point.time; 
      const m = emaMap.get(t);
      const a = atrMap.get(t);
      
      if (m !== undefined && a !== undefined) {
          upper.push({ time: t, value: m + a * multiplier });
          middle.push({ time: t, value: m });
          lower.push({ time: t, value: m - a * multiplier });
      }
  }

  return { upper, middle, lower };
};

// Calculate Sniper Strategy Data
export const calculateSniperStrategy = (
    data: ExtendedCandlestickData[],
    ema20Period: number = 20,
    ema50Period: number = 50,
    ema200Period: number = 200,
    kcPeriod: number = 20,
    kcMultiplier: number = 2.5,
    stochKPeriod: number = 5,
    stochSmooth: number = 3
) => {
    // 1. Indicators
    const ema20 = calculateEMA(data, ema20Period);
    const ema50 = calculateEMA(data, ema50Period);
    const ema200 = calculateEMA(data, ema200Period);
    const kc = calculateKeltnerChannels(data, kcPeriod, kcMultiplier, kcPeriod); // Using kcPeriod for both EMA and ATR as per Lua implication (period=20)
    
    // Stochastic
    const stochK = calculateStochasticK(data, stochKPeriod);
    // Smooth K to get %K for the strategy (Lua: k = sma(stoch(close, k_period), smooth))
    const smoothK = calculateStochasticD(stochK, stochSmooth); 

    // 2. Align Data for Loop
    // Removed unused dataMap
    const ema20Map = new Map(ema20.map(d => [d.time, d.value]));
    const ema50Map = new Map(ema50.map(d => [d.time, d.value]));
    const ema200Map = new Map(ema200.map(d => [d.time, d.value]));
    const kcUpperMap = new Map(kc.upper.map(d => [d.time, d.value]));
    const kcLowerMap = new Map(kc.lower.map(d => [d.time, d.value]));
    const kMap = new Map(smoothK.map(d => [d.time, d.value]));

    const markers: SeriesMarker<Time>[] = [];
    const coloredBars: { time: Time; color: string; borderColor: string; wickColor: string }[] = [];

    // Constants
    const STOCH_UPPER = 90;
    const STOCH_LOWER = 10;
    const BULL_COLOR = '#26A69A';
    const BEAR_COLOR = '#EF5350';
    const NEUTRAL_COLOR = '#B2B5BE';

    // Iterate
    for (let i = 1; i < data.length; i++) {
        const time = data[i].time;
        const prevTime = data[i-1].time;

        const close = data[i].close;
        const e20 = ema20Map.get(time);
        const e50 = ema50Map.get(time);
        const e200 = ema200Map.get(time);
        const kVal = kMap.get(time);
        const kcUp = kcUpperMap.get(time);
        const kcLo = kcLowerMap.get(time);

        const prevE20 = ema20Map.get(prevTime);
        const prevE50 = ema50Map.get(prevTime);

        if (e20 === undefined || e50 === undefined || e200 === undefined || kVal === undefined || kcUp === undefined || kcLo === undefined || prevE20 === undefined || prevE50 === undefined) {
            continue;
        }

        // Logic
        const isUptrend = close > e200;
        const isDowntrend = close < e200;

        const crossUp = prevE50 > prevE20 && e20 > e50;
        const crossDown = prevE50 < prevE20 && e20 < e50;

        const sniperBuy = crossUp && isUptrend;
        const sniperSell = crossDown && isDowntrend;

        // Reversal
        const reversalSell = kVal >= STOCH_UPPER && kcUp <= close;
        const reversalBuy = kVal <= STOCH_LOWER && kcLo >= close;

        // Markers
        if (sniperBuy) {
            markers.push({ time, position: 'belowBar', color: 'green', shape: 'arrowUp', text: 'SNIPER BUY', size: 2 });
        }
        if (sniperSell) {
            markers.push({ time, position: 'aboveBar', color: 'red', shape: 'arrowDown', text: 'SNIPER SELL', size: 2 });
        }
        if (reversalBuy) {
             markers.push({ time, position: 'belowBar', color: 'orange', shape: 'circle', text: 'Rev Buy', size: 1 });
        }
        if (reversalSell) {
             markers.push({ time, position: 'aboveBar', color: 'orange', shape: 'circle', text: 'Rev Sell', size: 1 });
        }

        // Bar Coloring
        let barColor = NEUTRAL_COLOR;
        if (isUptrend && e20 > e50) {
            barColor = BULL_COLOR;
        } else if (isDowntrend && e20 < e50) {
            barColor = BEAR_COLOR;
        }
        
        coloredBars.push({
            time,
            color: barColor,
            borderColor: barColor,
            wickColor: barColor
        });
    }

    return {
        ema20,
        ema50,
        ema200,
        kcUpper: kc.upper,
        kcLower: kc.lower,
        markers,
        coloredBars
    };
};

// Helper function to calculate VWAP with Standard Deviation Bands
export const calculateVWAPBands = (data: ExtendedCandlestickData[]): { 
  vwap: { time: Time; value: number }[],
  upper1: { time: Time; value: number }[],
  lower1: { time: Time; value: number }[],
  upper2: { time: Time; value: number }[],
  lower2: { time: Time; value: number }[],
  upper3: { time: Time; value: number }[],
  lower3: { time: Time; value: number }[]
} => {
  if (data.length === 0) return { vwap: [], upper1: [], lower1: [], upper2: [], lower2: [], upper3: [], lower3: [] };

  const vwap: { time: Time; value: number }[] = [];
  const upper1: { time: Time; value: number }[] = [];
  const lower1: { time: Time; value: number }[] = [];
  const upper2: { time: Time; value: number }[] = [];
  const lower2: { time: Time; value: number }[] = [];
  const upper3: { time: Time; value: number }[] = [];
  const lower3: { time: Time; value: number }[] = [];

  let cumulativePV = 0;
  let cumulativeV = 0;
  let cumulativePV2 = 0; // For variance
  let lastSessionDate = '';

  for (const candle of data) {
    const date = new Date((candle.time as number) * 1000);
    const sessionDate = date.toISOString().split('T')[0];

    if (sessionDate !== lastSessionDate) {
      cumulativePV = 0;
      cumulativeV = 0;
      cumulativePV2 = 0;
      lastSessionDate = sessionDate;
    }

    const typicalPrice = (candle.high + candle.low + candle.close) / 3;
    const volume = candle.volume || 0;

    cumulativePV += typicalPrice * volume;
    cumulativeV += volume;
    cumulativePV2 += typicalPrice * typicalPrice * volume;

    if (cumulativeV > 0) {
      const vwapValue = cumulativePV / cumulativeV;
      // Variance = (Sum(V * P^2) / Sum(V)) - VWAP^2
      const variance = Math.max(0, (cumulativePV2 / cumulativeV) - (vwapValue * vwapValue));
      const stdev = Math.sqrt(variance);

      vwap.push({ time: candle.time, value: vwapValue });
      upper1.push({ time: candle.time, value: vwapValue + stdev });
      lower1.push({ time: candle.time, value: vwapValue - stdev });
      upper2.push({ time: candle.time, value: vwapValue + stdev * 2 });
      lower2.push({ time: candle.time, value: vwapValue - stdev * 2 });
      upper3.push({ time: candle.time, value: vwapValue + stdev * 3 });
      lower3.push({ time: candle.time, value: vwapValue - stdev * 3 });
    }
  }

  return { vwap, upper1, lower1, upper2, lower2, upper3, lower3 };
};

// Define an 'averages' object similar to Pine Script for dynamic function selection
export const averages = {
  ema: calculateEMA,
  sma: calculateSMA,
  // Add other average types here if needed, e.g., wma: calculateWMA,
  titles: ['ema', 'sma'] // Used for input selection
};