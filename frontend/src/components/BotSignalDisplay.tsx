import { useRef } from 'react';
import { Box, Typography, Paper, Chip, IconButton } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

// Define a type for the bot signals
export interface BotSignal {
  id: string;
  strategy: string;
  direction: 'long' | 'short';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  timestamp: string;
}

interface BotSignalDisplayProps {
  signals: BotSignal[];
}

// Mock signal data for initial UI development
const mockSignals: BotSignal[] = [
  // {
  //   id: '1',
  //   strategy: 'GodStra',
  //   direction: 'long',
  //   entryPrice: 71000.50,
  //   stopLoss: 70500.00,
  //   takeProfit: 72500.00,
  //   timestamp: new Date().toISOString(),
  // },
  // {
  //   id: '2',
  //   strategy: 'Supertrend',
  //   direction: 'short',
  //   entryPrice: 0.13,
  //   stopLoss: 0.14,
  //   takeProfit: 0.12,
  //   timestamp: new Date().toISOString(),
  // },
];

const BotSignalDisplay = ({ signals = mockSignals }: BotSignalDisplayProps) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scrollLeft = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: -300, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: 300, behavior: 'smooth' });
    }
  };

  if (signals.length === 0) {
    return (
      <Box sx={{ p: 2, borderTop: '1px solid #333' }}>
        <Typography variant="h6" gutterBottom>
          Bot Signals
        </Typography>
        <Typography variant="body2" color="text.secondary">
          No active bot signals for this pair.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 2, borderTop: '1px solid #333' }}>
      <Typography variant="h6" gutterBottom>
        Bot Signals
      </Typography>
      
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <IconButton onClick={scrollLeft} sx={{ mr: 1 }}>
          <ChevronLeftIcon />
        </IconButton>

        <Box 
          ref={scrollContainerRef}
          sx={{ 
            display: 'flex', 
            gap: 2, 
            overflowX: 'auto', 
            flexGrow: 1,
            // Hide scrollbar for cleaner look, relies on buttons
            '&::-webkit-scrollbar': { display: 'none' },
            msOverflowStyle: 'none',  // IE and Edge
            scrollbarWidth: 'none',  // Firefox
          }}
        >
          {signals.map(signal => (
            <Paper key={signal.id} sx={{ p: 2, minWidth: 250, backgroundColor: '#2e2e2e', flexShrink: 0 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle1">{signal.strategy}</Typography>
                <Chip
                  label={signal.direction.toUpperCase()}
                  color={signal.direction === 'long' ? 'success' : 'error'}
                  size="small"
                />
              </Box>
              <Typography variant="body2">Entry: {signal.entryPrice}</Typography>
              <Typography variant="body2">Stop Loss: {signal.stopLoss}</Typography>
              <Typography variant="body2">Take Profit: {signal.takeProfit}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                {new Date(signal.timestamp).toLocaleString()}
              </Typography>
            </Paper>
          ))}
        </Box>

        <IconButton onClick={scrollRight} sx={{ ml: 1 }}>
          <ChevronRightIcon />
        </IconButton>
      </Box>
    </Box>
  );
};

export default BotSignalDisplay;
