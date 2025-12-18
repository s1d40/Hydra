import React, { useState, useEffect, useRef } from 'react';
import { Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Alert } from '@mui/material';

interface OrderBookLevel {
  price: number;
  amount: number;
  total?: number;
}

interface BinanceDOMProps {
  pair: string;
}

const BinanceDOM: React.FC<BinanceDOMProps> = ({ pair }) => {
  const [bids, setBids] = useState<OrderBookLevel[]>([]);
  const [asks, setAsks] = useState<OrderBookLevel[]>([]);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const pairSlug = pair.replace('/', '-');
    const wsUrl = `ws://localhost:8000/ws/order_book/${pairSlug}`;

    let isMounted = true;

    const connect = () => {
        if (wsRef.current) {
            wsRef.current.close();
        }

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
            if (isMounted) setError(null);
        };

        ws.onmessage = (event) => {
          if (!isMounted) return;
          try {
              const data = JSON.parse(event.data);
              console.log("DOM WS Message received:", data);
              
              const processLevels = (levels: [number, number][]) => {
                let total = 0;
                return levels.map(([price, amount]) => {
                  total += amount;
                  return { price, amount, total };
                });
              };

              setBids(processLevels(data.bids));
              setAsks(processLevels(data.asks).reverse()); // Asks usually shown descending
          } catch (e) {
              console.error("Error parsing DOM data", e);
          }
        };

        ws.onerror = (e) => {
            if (isMounted) setError("DOM Stream Connection Error");
            console.error("DOM WebSocket error", e);
        };

        ws.onclose = () => {
            // Optional: implement reconnect logic here if desired
        };
    };

    connect();

    return () => {
      isMounted = false;
      if (wsRef.current) {
          if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
              wsRef.current.close();
          }
          wsRef.current = null;
      }
    };
  }, [pair]);

  const maxTotal = Math.max(
    bids.length > 0 ? bids[bids.length - 1].total || 0 : 0,
    asks.length > 0 ? asks[0].total || 0 : 0
  );

  return (
    <Box sx={{ p: 1, backgroundColor: '#1e1e1e', borderRadius: 1, border: '1px solid #333', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <Typography variant="subtitle2" sx={{ mb: 1, color: 'primary.main', fontWeight: 'bold' }}>
        Order Book (DOM) - {pair}
      </Typography>
      
      {error && <Alert severity="error" sx={{ py: 0, mb: 1, fontSize: '0.7rem' }}>{error}</Alert>}

      <TableContainer component={Box} sx={{ flexGrow: 1, overflowY: 'auto' }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ p: 0.5, fontSize: '0.7rem', backgroundColor: '#1e1e1e', color: '#888' }}>Price</TableCell>
              <TableCell align="right" sx={{ p: 0.5, fontSize: '0.7rem', backgroundColor: '#1e1e1e', color: '#888' }}>Size</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {/* Asks (Sells) */}
            {asks.map((level, i) => (
              <TableRow key={`ask-${i}`} sx={{ height: 20, position: 'relative' }}>
                <TableCell sx={{ p: 0.5, fontSize: '0.75rem', color: '#ef5350', border: 'none' }}>
                  {level.price.toFixed(2)}
                </TableCell>
                <TableCell align="right" sx={{ p: 0.5, fontSize: '0.75rem', color: '#eee', border: 'none', position: 'relative', zIndex: 1 }}>
                  {level.amount.toFixed(3)}
                  <Box sx={{ 
                    position: 'absolute', right: 0, top: 0, bottom: 0, 
                    width: `${((level.total || 0) / maxTotal) * 100}%`, 
                    backgroundColor: 'rgba(239, 83, 80, 0.15)', 
                    zIndex: -1 
                  }} />
                </TableCell>
              </TableRow>
            ))}
            
            {/* Spread / Mid Price Placeholder */}
            <TableRow sx={{ backgroundColor: '#2a2a2a' }}>
              <TableCell colSpan={2} align="center" sx={{ p: 0.2, fontSize: '0.6rem', color: '#888' }}>
                SPREAD
              </TableCell>
            </TableRow>

            {/* Bids (Buys) */}
            {bids.map((level, i) => (
              <TableRow key={`bid-${i}`} sx={{ height: 20, position: 'relative' }}>
                <TableCell sx={{ p: 0.5, fontSize: '0.75rem', color: '#26a69a', border: 'none' }}>
                  {level.price.toFixed(2)}
                </TableCell>
                <TableCell align="right" sx={{ p: 0.5, fontSize: '0.75rem', color: '#eee', border: 'none', position: 'relative', zIndex: 1 }}>
                  {level.amount.toFixed(3)}
                  <Box sx={{ 
                    position: 'absolute', right: 0, top: 0, bottom: 0, 
                    width: `${((level.total || 0) / maxTotal) * 100}%`, 
                    backgroundColor: 'rgba(38, 166, 154, 0.15)', 
                    zIndex: -1 
                  }} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default BinanceDOM;