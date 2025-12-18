import { Box, ButtonGroup, Button } from '@mui/material';
import { allIndicators } from '../configs/indicatorsConfig'; // Import allIndicators

interface IndicatorSelectorsProps {
  activeIndicators: Record<string, boolean>; // Active state managed by parent
  onIndicatorsChange: (indicators: Record<string, boolean>) => void;
}

const IndicatorSelectors = ({ activeIndicators, onIndicatorsChange }: IndicatorSelectorsProps) => {

  const handleToggleIndicator = (indicatorId: string) => {
    const newActiveState = {
      ...activeIndicators,
      [indicatorId]: !activeIndicators[indicatorId],
    };
    onIndicatorsChange(newActiveState);
  };

  return (
    <Box>
      <ButtonGroup variant="contained" aria-label="indicator buttons">
        {allIndicators
          .filter(indicator => !['macd', 'rsi', 'adx'].includes(indicator.id))
          .map(indicator => (
          <Button
            key={indicator.id}
            onClick={() => handleToggleIndicator(indicator.id)}
            color={activeIndicators[indicator.id] ? 'primary' : 'inherit'}
          >
            {indicator.name}
          </Button>
        ))}
      </ButtonGroup>
    </Box>
  );
};

export default IndicatorSelectors;
