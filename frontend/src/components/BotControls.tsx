import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Box, Button, Typography, Chip, CircularProgress, Alert, Paper, IconButton, Collapse } from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import TerminalIcon from '@mui/icons-material/Terminal';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';

// Use port 8000 for the unified backend
const API_BASE_URL = 'http://localhost:8000/api/v1/bot';
const WS_LOGS_URL = 'ws://localhost:8000/ws/logs';

interface BotControlsProps {
  status: 'stopped' | 'running' | 'unknown';
  onStatusRefresh: () => void;
}

const BotControls = ({ status, onStatusRefresh }: BotControlsProps) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // WebSocket for Logs
  useEffect(() => {
    if (!showLogs) {
        return; 
    }

    const ws = new WebSocket(WS_LOGS_URL);

    ws.onopen = () => {
        console.log('Connected to Log WebSocket');
    };

    ws.onmessage = (event) => {
        setLogs((prevLogs) => {
            const newLogs = [...prevLogs, event.data];
            return newLogs.slice(-500); // Reduce history for performance
        });
    };

    ws.onerror = (e) => {
        console.error('Log WebSocket error:', e);
    };

    return () => {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close();
        }
    };
  }, [showLogs]);

  // Auto-scroll
  useEffect(() => {
    if (showLogs && logsEndRef.current) {
        logsEndRef.current.scrollIntoView({ behavior: 'auto' });
    }
  }, [logs, showLogs]);

  const handleStart = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.post(`${API_BASE_URL}/start`);
      if (response.data.status === 'success') {
        setShowLogs(true);
        onStatusRefresh();
      } else {
        setError(response.data.message);
      }
    } catch (err: unknown) {
      let message = 'Failed to start bot';
      if (axios.isAxiosError(err)) {
        message = err.response?.data?.message || message;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.post(`${API_BASE_URL}/stop`);
      if (response.data.status === 'success') {
        onStatusRefresh();
      } else {
        setError(response.data.message);
      }
    } catch (err: unknown) {
      let message = 'Failed to stop bot';
      if (axios.isAxiosError(err)) {
        message = err.response?.data?.message || message;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ borderBottom: '1px solid #333', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="h6">System Status:</Typography>
            <Chip 
                label={status.toUpperCase()} 
                color={status === 'running' ? 'success' : status === 'stopped' ? 'error' : 'default'}
                variant="filled"
            />
        </Box>
        
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            {error && <Alert severity="error" sx={{ py: 0, px: 1 }}>{error}</Alert>}
            
            <Button 
            variant="contained" 
            color="success" 
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <PlayArrowIcon />}
            onClick={handleStart}
            disabled={loading || status === 'running'}
            >
            Start Bot
            </Button>
            <Button 
            variant="contained" 
            color="error" 
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <StopIcon />}
            onClick={handleStop}
            disabled={loading || status === 'stopped'}
            >
            Stop Bot
            </Button>
            
            <IconButton onClick={() => setShowLogs(!showLogs)} color={showLogs ? 'primary' : 'default'} title="Toggle Logs">
                <TerminalIcon />
                {showLogs ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
            </IconButton>
        </Box>
      </Box>

      <Collapse in={showLogs}>
        <Paper 
            sx={{ 
                m: 2, 
                mt: 0, 
                p: 1, 
                backgroundColor: '#0a0a0a', 
                color: '#00ff00', 
                fontFamily: 'monospace', 
                fontSize: '0.8rem',
                height: '200px', 
                overflowY: 'auto',
                border: '1px solid #333'
            }}
        >
            {logs.length === 0 && <Typography sx={{ color: '#666' }}>Waiting for logs...</Typography>}
            {logs.map((log, index) => (
                <div key={index} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{log}</div>
            ))}
            <div ref={logsEndRef} />
        </Paper>
      </Collapse>
    </Box>
  );
};

export default BotControls;
