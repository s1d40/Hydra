import { useState, useEffect } from 'react';
import axios from 'axios';
import { Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Chip } from '@mui/material';

interface JournalEntry {
    id: number;
    timestamp: string;
    symbol: string;
    order_id: string;
    side: string;
    amount: number;
    price: number;
    setup_tag: string;
    conviction: string;
    r_multiple: number;
}

const API_BASE_URL = 'http://localhost:8000';

const JournalDisplay = () => {
    const [entries, setEntries] = useState<JournalEntry[]>([]);

    const fetchEntries = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/api/journal`);
            setEntries(response.data);
        } catch (err) {
            console.error("Error fetching journal entries", err);
        }
    };

    useEffect(() => {
        fetchEntries();
        const interval = setInterval(fetchEntries, 10000);
        return () => clearInterval(interval);
    }, []);

    if (entries.length === 0) {
        return (
            <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">No journal entries yet. Execute a trade to start journaling.</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ mt: 2 }}>
            <Typography variant="h6" gutterBottom color="primary">Institutional Trade Journal</Typography>
            <TableContainer component={Paper} sx={{ backgroundColor: '#1e1e1e', border: '1px solid #333' }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ color: '#aaa', fontSize: '0.75rem' }}>Time</TableCell>
                            <TableCell sx={{ color: '#aaa', fontSize: '0.75rem' }}>Pair</TableCell>
                            <TableCell sx={{ color: '#aaa', fontSize: '0.75rem' }}>Setup</TableCell>
                            <TableCell sx={{ color: '#aaa', fontSize: '0.75rem' }}>Conviction</TableCell>
                            <TableCell sx={{ color: '#aaa', fontSize: '0.75rem' }}>R</TableCell>
                            <TableCell sx={{ color: '#aaa', fontSize: '0.75rem' }} align="right">Price</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {entries.map((entry) => (
                            <TableRow key={entry.id} sx={{ '&:hover': { backgroundColor: '#2a2a2a' } }}>
                                <TableCell sx={{ fontSize: '0.7rem' }}>{new Date(entry.timestamp).toLocaleTimeString()}</TableCell>
                                <TableCell sx={{ fontSize: '0.75rem', fontWeight: 'bold' }}>{entry.symbol}</TableCell>
                                <TableCell>
                                    <Chip label={entry.setup_tag} size="small" variant="outlined" sx={{ fontSize: '0.65rem', height: '20px' }} />
                                </TableCell>
                                <TableCell>
                                    <Chip 
                                        label={entry.conviction} 
                                        size="small" 
                                        color={entry.conviction === 'High' ? 'success' : entry.conviction === 'Medium' ? 'warning' : 'default'}
                                        sx={{ fontSize: '0.65rem', height: '20px' }} 
                                    />
                                </TableCell>
                                <TableCell sx={{ fontSize: '0.75rem', color: entry.r_multiple >= 2 ? 'success.main' : 'text.primary' }}>
                                    {entry.r_multiple.toFixed(1)}R
                                </TableCell>
                                <TableCell align="right" sx={{ fontSize: '0.75rem' }}>{entry.price.toFixed(2)}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
};

export default JournalDisplay;
