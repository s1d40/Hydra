import React from 'react';
import { Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';

interface BinanceOpenOrdersDisplayProps {
  openOrders: Array<{
    symbol: string;
    orderId: number;
    price: string;
    origQty: string;
    executedQty: string;
    side: string;
    type: string;
    time: number;
  }>;
}

const BinanceOpenOrdersDisplay: React.FC<BinanceOpenOrdersDisplayProps> = ({ openOrders }) => {
  return (
    <Box sx={{ mt: 2, p: 2, border: '1px solid #444', borderRadius: '4px', backgroundColor: '#2e2e2e' }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Binance Open Orders
      </Typography>
      {openOrders.length > 0 ? (
        <TableContainer component={Paper} sx={{ backgroundColor: '#2e2e2e', boxShadow: 'none', maxHeight: 300 }}>
          <Table size="small" stickyHeader aria-label="binance open orders">
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: 'text.secondary', backgroundColor: '#2e2e2e' }}>Symbol</TableCell>
                <TableCell sx={{ color: 'text.secondary', backgroundColor: '#2e2e2e' }}>Side</TableCell>
                <TableCell sx={{ color: 'text.secondary', backgroundColor: '#2e2e2e' }}>Type</TableCell>
                <TableCell align="right" sx={{ color: 'text.secondary', backgroundColor: '#2e2e2e' }}>Price</TableCell>
                <TableCell align="right" sx={{ color: 'text.secondary', backgroundColor: '#2e2e2e' }}>Amount</TableCell>
                <TableCell align="right" sx={{ color: 'text.secondary', backgroundColor: '#2e2e2e' }}>Filled</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {openOrders.map((order) => (
                <TableRow key={order.orderId}>
                  <TableCell component="th" scope="row" sx={{ color: 'text.primary' }}>
                    {order.symbol}
                  </TableCell>
                  <TableCell sx={{ color: order.side === 'BUY' ? 'success.main' : 'error.main' }}>
                    {order.side}
                  </TableCell>
                  <TableCell sx={{ color: 'text.primary' }}>{order.type}</TableCell>
                  <TableCell align="right" sx={{ color: 'text.primary' }}>{parseFloat(order.price).toFixed(2)}</TableCell>
                  <TableCell align="right" sx={{ color: 'text.primary' }}>{parseFloat(order.origQty)}</TableCell>
                  <TableCell align="right" sx={{ color: 'text.primary' }}>{parseFloat(order.executedQty)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No open orders found.
        </Typography>
      )}
    </Box>
  );
};

export default BinanceOpenOrdersDisplay;
