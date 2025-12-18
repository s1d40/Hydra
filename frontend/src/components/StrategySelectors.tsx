import { Box, ButtonGroup, Button, Typography } from '@mui/material';
import { useState } from 'react';

// For now, we'll use a hardcoded list of strategies.
// Later, this could come from a config file or an API call.
const availableStrategies = [
  'GodStra',
  'Heracles',
  'Supertrend',
  'Strategy001',
];

interface StrategySelectorsProps {
  onStrategyToggle: (strategy: string, isActive: boolean) => void;
}

const StrategySelectors = ({ onStrategyToggle }: StrategySelectorsProps) => {
  const [activeStrategies, setActiveStrategies] = useState<Record<string, boolean>>({});

  const handleToggleStrategy = (strategy: string) => {
    const newActiveState = !activeStrategies[strategy];
    setActiveStrategies(prev => ({
      ...prev,
      [strategy]: newActiveState,
    }));
    onStrategyToggle(strategy, newActiveState);
  };

  return (
    <Box sx={{ p: 2, borderTop: '1px solid #333' }}>
      <Typography variant="h6" gutterBottom>
        Freqtrade Strategies
      </Typography>
      <ButtonGroup variant="contained" aria-label="strategy selector buttons">
        {availableStrategies.map(strategy => (
          <Button
            key={strategy}
            onClick={() => handleToggleStrategy(strategy)}
            color={activeStrategies[strategy] ? 'primary' : 'inherit'}
          >
            {strategy}
          </Button>
        ))}
      </ButtonGroup>
    </Box>
  );
};

export default StrategySelectors;
