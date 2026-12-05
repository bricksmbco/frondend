import React, { useState, useEffect } from 'react';
import { Box, Typography, Paper, CircularProgress, Alert } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { paymentApi, coalApi } from '../services/api';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';

const SupplierPaymentsTab = ({ supplierId, purchaseId }) => {
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalPaid, setTotalPaid] = useState(0);

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true);

        if (purchaseId) {
          // Get payments by purchase ID
          const paymentsResponse = await coalApi.getPaymentsByPurchase(purchaseId);
          setPayments(paymentsResponse.data.data || []);

          // Get total paid for purchase
          const totalResponse = await coalApi.getPurchaseTotalPaid(purchaseId);
          setTotalPaid(totalResponse.data.data.totalPaid || 0);
        } else if (supplierId) {
          // Get supplier payments
          const paymentsResponse = await paymentApi.getSupplierPayments(supplierId);
          setPayments(paymentsResponse.data.data.content || []);

          // Get total paid to supplier
          const totalResponse = await paymentApi.getSupplierTotal(supplierId);
          setTotalPaid(totalResponse.data.data.totalPaid || 0);
        }

      } catch (err) {
        enqueueSnackbar(err.response?.data?.message || 'Failed to load payments', { variant: 'error' });
        setError(err.response?.data?.message || 'Failed to load payments');
      } finally {
        setLoading(false);
      }
    };

    if (supplierId || purchaseId) {
      fetchPayments();
    }
  }, [supplierId, purchaseId, enqueueSnackbar]);

  const columns = [
    { field: 'paymentNumber', headerName: 'Payment #', width: 150 },
    {
      field: 'paymentDate',
      headerName: 'Date',
      width: 120,
      valueFormatter: (params) => params.value ? new Date(params.value).toLocaleDateString('en-IN') : '-',
    },
    {
      field: 'amount',
      headerName: 'Amount',
      width: 120,
      valueFormatter: (params) => `₹${Number(params.amount)?.toLocaleString() ?? ''}`,
    },
    {
      field: 'paymentMode',
      headerName: 'Mode',
      width: 120,
      valueFormatter: (params) => params.value || '-',
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      valueFormatter: (params) => params.value || '-',
    },
    {
      field: 'remarks',
      headerName: 'Remarks',
      width: 200,
      valueFormatter: (params) => params.value || '-',
    },
  ];

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={2}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ p: 2 }}>
        {error}
      </Alert>
    );
  }

  return (
    <Paper sx={{ p: 2, mb: 2 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h6" component="div">Supplier Payments</Typography>
        <Box>
          <Typography variant="body2" color="text.secondary">Total Paid: ₹{totalPaid.toLocaleString()}</Typography>
        </Box>
      </Box>

      <DataGrid
        rows={payments}
        columns={columns}
        pageSize={5}
        rowsPerPageOptions={[5]}
        disableSelectionOnClick
        getRowId={(row) => row.id}
        sx={{ height: 400, '& .MuiDataGrid-cell': { padding: '8px' } }}
      />
    </Paper>
  );
};

export default SupplierPaymentsTab;