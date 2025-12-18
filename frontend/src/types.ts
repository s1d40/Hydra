// This file will hold all common TypeScript types for the application.

export interface Signal {
  id?: number; // Optional as it might be trade_id
  trade_id?: number;
  pair: string;
  strategy: string;
  open_date: string;
  open_rate: number;
  stake_amount: number;
  is_short?: boolean;
  stop_loss?: number;
  // Allow unknown properties if necessary, but prefer explicit definition
  // [key: string]: unknown; 
}