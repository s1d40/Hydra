import React from 'react';
import { Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';

interface BinanceAccountInfoDisplayProps {
  accountInfo: Array<{
    asset: string;
    balance: number;
    available_balance: number;
  }>;
}

const BinanceAccountInfoDisplay: React.FC<BinanceAccountInfoDisplayProps> = ({ accountInfo }) => {
  return (
    <Box sx={{ mt: 2, p: 2, border: '1px solid #444', borderRadius: '4px', backgroundColor: '#2e2e2e' }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Binance Futures Account
      </Typography>
      {accountInfo.length > 0 ? (
        <TableContainer component={Paper} sx={{ backgroundColor: '#2e2e2e', boxShadow: 'none' }}>
          <Table size="small" aria-label="binance account info">
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: 'text.secondary' }}>Asset</TableCell>
                <TableCell align="right" sx={{ color: 'text.secondary' }}>Balance</TableCell>
                <TableCell align="right" sx={{ color: 'text.secondary' }}>Available</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {accountInfo.map((item) => (
                <TableRow key={item.asset}>
                  <TableCell component="th" scope="row" sx={{ color: 'text.primary' }}>
                    {item.asset}
                  </TableCell>
                  <TableCell align="right" sx={{ color: 'text.primary' }}>{item.balance.toFixed(8)}</TableCell>
                  <TableCell align="right" sx={{ color: 'text.primary' }}>{item.available_balance.toFixed(8)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No Binance account information available.
        </Typography>
      )}
    </Box>
  );
};

export default BinanceAccountInfoDisplay;
