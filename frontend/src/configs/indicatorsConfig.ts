// frontend/src/configs/indicatorsConfig.ts

import type { CandlestickSeriesOptions, LineSeriesOptions } from 'lightweight-charts';
import { 
  calculateEMA, 
  calculateSMA, 
  calculateKeltnerChannels, 
  calculateSniperStrategy, 
  calculateVWAPBands,
  calculateRSI,
  calculateMACD,
  calculateADX
} from '../utils/indicators';

// Define types for indicator parameters (matching Pine Script input types)
export type IndicatorParamType = 'number' | 'boolean' | 'string_selection' | 'color';

export interface IndicatorParameter {
  name: string;
  label: string;
  type: IndicatorParamType;
  defaultValue: number | boolean | string;
  options?: string[]; // For 'string_selection' type
  min?: number; // For 'number' type
  max?: number; // For 'number' type
  step?: number; // For 'number' type
}

// Define the structure for an Indicator Configuration
export interface IndicatorConfig {
  id: string; // Unique identifier for the indicator (e.g., 'ema20')
  name: string; // Display name (e.g., 'EMA 20')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  calcFunction: (...args: any[]) => any; // Reference to the calculation function in indicators.ts
  parameters: IndicatorParameter[]; // List of parameters for this indicator
  plotType: 'line' | 'candlestick' | 'histogram' | 'area' | 'bands' | 'composite' | 'vwap' | 'macd'; // Type of series to add
  plotOptions: Partial<LineSeriesOptions | CandlestickSeriesOptions>; // Default plotting options
  isOverlay: boolean; // True if it plots on the main price scale, false for a new separate scale
}

// --- Default Indicator Configurations ---

// Moving Average (Example, existing one from TradingChart)
export const ma20Indicator: IndicatorConfig = {
  id: 'ma20',
  name: 'MA 20',
  calcFunction: calculateSMA,
  parameters: [
    { name: 'period', label: 'Period', type: 'number', defaultValue: 20, min: 1, max: 200 },
    { name: 'color', label: 'Color', type: 'color', defaultValue: 'blue' },
    { name: 'lineWidth', label: 'Line Width', type: 'number', defaultValue: 2, min: 1, max: 5 },
  ],
  plotType: 'line',
  plotOptions: { color: 'blue', lineWidth: 2, title: 'MA 20' },
  isOverlay: true,
};


// EMA 20
export const ema20Indicator: IndicatorConfig = {
  id: 'ema20',
  name: 'EMA 20 (Gatilho Curta)',
  calcFunction: calculateEMA,
  parameters: [
    { name: 'period', label: 'Period', type: 'number', defaultValue: 20, min: 1, max: 200 },
    { name: 'color', label: 'Color', type: 'color', defaultValue: '#00FF00' }, // Neon Green
    { name: 'lineWidth', label: 'Line Width', type: 'number', defaultValue: 2, min: 1, max: 5 },
  ],
  plotType: 'line',
  plotOptions: { color: '#00FF00', lineWidth: 2, title: 'EMA 20' },
  isOverlay: true,
};

// EMA 50
export const ema50Indicator: IndicatorConfig = {
  id: 'ema50',
  name: 'EMA 50 (Tendência Média)',
  calcFunction: calculateEMA,
  parameters: [
    { name: 'period', label: 'Period', type: 'number', defaultValue: 50, min: 1, max: 200 },
    { name: 'color', label: 'Color', type: 'color', defaultValue: '#FFD700' }, // Gold
    { name: 'lineWidth', label: 'Line Width', type: 'number', defaultValue: 2, min: 1, max: 5 },
  ],
  plotType: 'line',
  plotOptions: { color: '#FFD700', lineWidth: 2, title: 'EMA 50' },
  isOverlay: true,
};

// EMA 200
export const ema200Indicator: IndicatorConfig = {
  id: 'ema200',
  name: 'EMA 200 (Mestra Longa)',
  calcFunction: calculateEMA,
  parameters: [
    { name: 'period', label: 'Period', type: 'number', defaultValue: 200, min: 1, max: 500 },
    { name: 'color', label: 'Color', type: 'color', defaultValue: '#FF0000' }, // Red
    { name: 'lineWidth', label: 'Line Width', type: 'number', defaultValue: 3, min: 1, max: 5 },
  ],
  plotType: 'line',
  plotOptions: { color: '#FF0000', lineWidth: 3, title: 'EMA 200' },
  isOverlay: true,
};

// Keltner Channels
export const keltnerChannelsIndicator: IndicatorConfig = {
  id: 'keltnerChannels',
  name: 'Keltner Channels',
  calcFunction: calculateKeltnerChannels,
  parameters: [
    { name: 'period', label: 'Period', type: 'number', defaultValue: 20, min: 1, max: 100 },
    { name: 'multiplier', label: 'Multiplier', type: 'number', defaultValue: 2.0, min: 0.1, max: 5.0, step: 0.1 },
    { name: 'atrPeriod', label: 'ATR Period', type: 'number', defaultValue: 10, min: 1, max: 50 },
  ],
  plotType: 'bands',
  plotOptions: { color: '#2962FF' }, // Base color
  isOverlay: true,
};

// Sniper Strategy
export const sniperStrategyIndicator: IndicatorConfig = {
  id: 'sniperStrategy',
  name: 'Sniper Strategy (Overlay)',
  calcFunction: calculateSniperStrategy,
  parameters: [
    { name: 'ema20Period', label: 'EMA 20', type: 'number', defaultValue: 20 },
    { name: 'ema50Period', label: 'EMA 50', type: 'number', defaultValue: 50 },
    { name: 'ema200Period', label: 'EMA 200', type: 'number', defaultValue: 200 },
    { name: 'kcPeriod', label: 'KC Period', type: 'number', defaultValue: 20 },
    { name: 'kcMultiplier', label: 'KC Multiplier', type: 'number', defaultValue: 2.5 },
    { name: 'stochKPeriod', label: 'Stoch K', type: 'number', defaultValue: 5 },
    { name: 'stochSmooth', label: 'Stoch Smooth', type: 'number', defaultValue: 3 },
  ],
  plotType: 'composite',
  plotOptions: {}, // No single option for composite
  isOverlay: true,
};

// Institutional VWAP
export const vwapIndicator: IndicatorConfig = {
  id: 'vwap',
  name: 'Institutional VWAP',
  calcFunction: calculateVWAPBands,
  parameters: [],
  plotType: 'vwap',
  plotOptions: { color: '#FF00FF', lineWidth: 2, title: 'VWAP' },
  isOverlay: true,
};

// Smart Money Concepts (Placeholder for toggle logic)
export const smcIndicator: IndicatorConfig = {
  id: 'smc',
  name: 'Smart Money Concepts (FVG/Pools)',
  calcFunction: () => ({}), // Handled specially in TradingChart
  parameters: [],
  plotType: 'line', // Not used
  plotOptions: {},
  isOverlay: true,
};

// RSI
export const rsiIndicator: IndicatorConfig = {
  id: 'rsi',
  name: 'Relative Strength Index (RSI)',
  calcFunction: calculateRSI,
  parameters: [
    { name: 'period', label: 'Period', type: 'number', defaultValue: 14, min: 1, max: 50 },
  ],
  plotType: 'line',
  plotOptions: { color: '#7E57C2', lineWidth: 2, title: 'RSI' },
  isOverlay: false,
};

// MACD
export const macdIndicator: IndicatorConfig = {
  id: 'macd',
  name: 'MACD',
  calcFunction: calculateMACD,
  parameters: [
    { name: 'fast', label: 'Fast Period', type: 'number', defaultValue: 12 },
    { name: 'slow', label: 'Slow Period', type: 'number', defaultValue: 26 },
    { name: 'signal', label: 'Signal Period', type: 'number', defaultValue: 9 },
  ],
  plotType: 'macd',
  plotOptions: {},
  isOverlay: false,
};

// ADX
export const adxIndicator: IndicatorConfig = {
  id: 'adx',
  name: 'Average Directional Index (ADX)',
  calcFunction: calculateADX,
  parameters: [
    { name: 'period', label: 'Period', type: 'number', defaultValue: 14 },
  ],
  plotType: 'line',
  plotOptions: { color: '#FF9800', lineWidth: 2, title: 'ADX' },
  isOverlay: false,
};

// --- Array of all available indicators ---
export const allIndicators: IndicatorConfig[] = [
  sniperStrategyIndicator,
  vwapIndicator,
  smcIndicator,
  ma20Indicator,
  ema20Indicator,
  ema50Indicator,
  ema200Indicator,
  keltnerChannelsIndicator,
  rsiIndicator,
  macdIndicator,
  adxIndicator,
];