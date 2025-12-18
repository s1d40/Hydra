import { Box, ToggleButtonGroup, ToggleButton } from '@mui/material';

const timeframes = ['5m', '15m', '1h', '4h'];

interface TimeframeSelectorProps {
  selectedTimeframe: string;
  onTimeframeChange: (newTimeframe: string) => void;
}

const TimeframeSelector = ({ selectedTimeframe, onTimeframeChange }: TimeframeSelectorProps) => {
  
  const handleChange = (
    event: React.MouseEvent<HTMLElement>,
    newTimeframe: string | null,
  ) => {
    if (newTimeframe !== null) {
      onTimeframeChange(newTimeframe);
    }
  };

  return (
    <Box sx={{ mb: 1 }}>
      <ToggleButtonGroup
        value={selectedTimeframe}
        exclusive
        onChange={handleChange}
        aria-label="timeframe selector"
        size="small"
      >
        {timeframes.map((tf) => (
          <ToggleButton key={tf} value={tf} aria-label={`${tf} timeframe`}>
            {tf}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
};

export default TimeframeSelector;
