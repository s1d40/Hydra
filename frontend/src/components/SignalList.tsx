import { List, ListItemButton, ListItemText, Typography, Box } from '@mui/material';
import type { Signal } from '../types';

interface SignalListProps {
  signals: Signal[];
  selectedSignal: Signal | null;
  onSignalSelect: (signal: Signal | null) => void;
  availableSymbols: string[];
  botStatus: 'stopped' | 'running' | 'unknown';
}

const SignalList = ({ signals, selectedSignal, onSignalSelect, availableSymbols }: SignalListProps) => {
  // Use exchange symbols as the primary list
  const pairs = availableSymbols.length > 0 ? availableSymbols : signals.map(s => s.pair);
  const uniquePairs = Array.from(new Set(pairs)).sort();

  if (uniquePairs.length === 0) {
    return <Typography sx={{ p: 2 }}>Loading symbols...</Typography>;
  }

  return (
    <Box>
      <Typography variant="h6" component="h2" sx={{ p: 2, borderBottom: '1px solid #333' }}>
        Future Pairs
      </Typography>
      <List component="nav" aria-label="trading pairs">
        {uniquePairs.map((pair, index) => {
          const isSelected = selectedSignal?.pair === pair; 
          const signal = signals.find(s => s.pair === pair);
          
          return (
            <ListItemButton
              key={`${pair}-${index}`}
              selected={isSelected}
              onClick={() => {
                  if (signal) {
                      onSignalSelect(signal);
                  } else {
                      // Create a dummy signal for chart viewing
                      onSignalSelect({
                          pair: pair,
                          strategy: 'Direct/Exchange',
                          open_date: new Date().toISOString(),
                          open_rate: 0,
                          stake_amount: 0,
                          trade_id: -1,
                          is_short: false
                      } as Signal);
                  }
              }}
              sx={{
                  borderLeft: isSelected ? '4px solid #2962FF' : '4px solid transparent',
                  backgroundColor: isSelected ? 'rgba(41, 98, 255, 0.1)' : 'transparent',
                  '&:hover': {
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  },
                  transition: 'all 0.2s ease'
              }}
            >
              <ListItemText
                primary={pair}
                secondary={signal && signal.trade_id !== -1 ? `${signal.strategy} - Active` : "Market Data Available"}
                primaryTypographyProps={{ style: { fontWeight: isSelected ? 'bold' : 'normal', color: isSelected ? '#fff' : '#aaa' } }}
                secondaryTypographyProps={{ style: { fontSize: '0.65rem', opacity: 0.7 } }}
              />
            </ListItemButton>
          );
        })}
      </List>
    </Box>
  );
};

export default SignalList;