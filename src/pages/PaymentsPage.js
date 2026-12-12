import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Container,
  Paper,
  Typography,
  IconButton,
  Tooltip,
  useTheme,
  useMediaQuery,
  Grid,
  Card,
  CardContent,
  Chip,
  MenuItem,
  InputAdornment,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import { useForm, Controller, useWatch } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { paymentApi, customerApi, orderApi, supplierApi } from '../services/api';

const paymentSchema = yup.object({
  paymentNumber: yup.string().required('Payment number is required').max(50),
  customerId: yup.string().nullable(),
  supplierId: yup.string().nullable(),
  orderId: yup.string().nullable(),
  direction: yup.string().required('Direction is required'),
  paymentDate: yup.date().required('Payment date is required'),
  amount: yup.number().min(0.01, 'Amount must be greater than 0').required('Amount is required'),
  paymentMode: yup.string().required('Payment mode is required'),
  paymentType: yup.string().required('Payment type is required'),
  referenceNumber: yup.string().max(100),
  remarks: yup.string().max(500),
});

const PAYMENT_MODES = ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'];
const PAYMENT_TYPES = ['ORDER_PAYMENT', 'ADVANCE', 'REFUND'];
const PAYMENT_DIRECTIONS = ['INCOMING', 'OUTGOING'];

// Order options are loaded from the API (orderApi.getAll). No mock fallback —
// a fake dropdown would let users reference orders that don't exist.
const SAMPLE_ORDERS = [];

const getStatusColor = (status) => {
  switch (status) {
    case 'COMPLETED': return 'success';
    case 'PENDING': return 'warning';
    case 'CANCELLED': return 'error';
    case 'REVERSED': return 'default';
    default: return 'default';
  }
};

const getTypeLabel = (type) => {
  const labels = {
    'ORDER_PAYMENT': 'Order Payment',
    'ADVANCE': 'Advance',
    'REFUND': 'Refund',
  };
  return labels[type] || type;
};

const getModeLabel = (mode) => {
  const labels = {
    'CASH': 'Cash',
    'UPI': 'UPI',
    'BANK_TRANSFER': 'Bank Transfer',
    'CHEQUE': 'Cheque',
    'OTHER': 'Other',
  };
  return labels[mode] || mode;
};

export const PaymentsPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [payments, setPayments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [viewDialog, setViewDialog] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });

  // KPI Stats
  const [totalPayments, setTotalPayments] = useState(0);
  const [completedPayments, setCompletedPayments] = useState(0);
  const [pendingPayments, setPendingPayments] = useState(0);
  const [thisMonthPayments, setThisMonthPayments] = useState(0);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(paymentSchema),
    defaultValues: {
      paymentNumber: '',
      customerId: '',
      supplierId: '',
      orderId: '',
      direction: 'INCOMING',
      paymentDate: new Date().toISOString().split('T')[0],
      amount: 0,
      paymentMode: 'CASH',
      paymentType: 'ORDER_PAYMENT',
      referenceNumber: '',
      remarks: '',
    },
  });

  // Watch the customer/direction so dependent dropdowns update live
  const watchedCustomerId = useWatch({ control, name: 'customerId' });
  const watchedDirection = useWatch({ control, name: 'direction' });

  // Load customers, suppliers and orders for dropdowns
  useEffect(() => {
    const loadDropdowns = async () => {
      try {
        const custRes = await customerApi.getAll(0, 100, '', true);
        setCustomers(custRes.data?.data?.content || []);
      } catch (error) {
        console.error('Failed to load customers:', error);
      }
      try {
        const supRes = await supplierApi.getAll(0, 100, '');
        setSuppliers(supRes.data?.data?.content || []);
      } catch (error) {
        console.error('Failed to load suppliers:', error);
      }
      try {
        const ordRes = await orderApi.getAll(0, 100);
        setOrders(ordRes.data?.data?.content || []);
      } catch (error) {
        // Order API may not be available yet — fall back to sample data
        console.warn('Order API not available, using sample data');
        setOrders(SAMPLE_ORDERS);
      }
    };
    loadDropdowns();
  }, []);

  // Load payments
  useEffect(() => {
    const loadPayments = async () => {
      try {
        setLoading(true);
        const response = await paymentApi.getAll(paginationModel.page, paginationModel.pageSize, searchText);
        setPayments(response.data.data.content || []);
        setLoading(false);
      } catch (error) {
        enqueueSnackbar('Failed to load payments', { variant: 'error' });
        setLoading(false);
      }
    };
    loadPayments();
  }, [paginationModel.page, paginationModel.pageSize, searchText, enqueueSnackbar]);

  // Load KPIs from the full dataset (not just the current page)
  useEffect(() => {
    const loadKpis = async () => {
      try {
        const res = await paymentApi.getAll(0, 500, '');
        const allPayments = res.data?.data?.content || [];
        const total = allPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const completed = allPayments.filter(p => p.status === 'COMPLETED').length;
        const pending = allPayments.filter(p => p.status === 'PENDING').length;
        const now = new Date();
        const thisMonth = allPayments.filter(p => {
          const d = new Date(p.paymentDate);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }).length;
        setTotalPayments(total);
        setCompletedPayments(completed);
        setPendingPayments(pending);
        setThisMonthPayments(thisMonth);
      } catch (error) {
        console.error('Failed to load payment KPIs:', error);
      }
    };
    loadKpis();
  }, []);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      // Backend binds the Payment entity directly (numeric Long ids, enum strings).
      // Blank string ids would fail deserialization — normalize to null.
      const isOutgoing = data.direction === 'OUTGOING';
      const payload = {
        ...data,
        customerId: !isOutgoing ? (data.customerId ? Number(data.customerId) : null) : null,
        supplierId: isOutgoing ? (data.supplierId ? Number(data.supplierId) : null) : null,
        orderId: data.orderId ? Number(data.orderId) : null,
        direction: data.direction || 'INCOMING',
        paymentForPurchase: false,
        status: data.status || 'COMPLETED',
      };
      if (editingId) {
        await paymentApi.update(editingId, payload);
        enqueueSnackbar('Payment updated successfully', { variant: 'success' });
      } else {
        await paymentApi.create(payload);
        enqueueSnackbar('Payment created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
      // Reload payments
      const response = await paymentApi.getAll(paginationModel.page, paginationModel.pageSize, searchText);
      setPayments(response.data.data.content || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save payment', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (payment = null) => {
    if (payment) {
      setEditingId(payment.id);
      reset({
        paymentNumber: payment.paymentNumber,
        customerId: payment.customerId?.toString() || '',
        supplierId: payment.supplierId?.toString() || '',
        orderId: payment.orderId?.toString() || '',
        direction: payment.direction || 'INCOMING',
        paymentDate: payment.paymentDate,
        amount: payment.amount,
        paymentMode: payment.paymentMode,
        paymentType: payment.paymentType,
        referenceNumber: payment.referenceNumber || '',
        remarks: payment.remarks || '',
      });
    } else {
      reset({
        paymentNumber: `PAY-${Date.now()}`,
        customerId: '',
        supplierId: '',
        orderId: '',
        direction: 'INCOMING',
        paymentDate: new Date().toISOString().split('T')[0],
        amount: 0,
        paymentMode: 'CASH',
        paymentType: 'ORDER_PAYMENT',
        referenceNumber: '',
        remarks: '',
      });
      setEditingId(null);
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    reset();
    setEditingId(null);
  };

  const handleViewPayment = (payment) => {
    setSelectedPayment(payment);
    setViewDialog(true);
  };

  const handleCloseViewDialog = () => {
    setViewDialog(false);
    setSelectedPayment(null);
  };

  const columns = [
    { field: 'paymentNumber', headerName: 'Payment #', width: 130 },
    {
      field: 'customerName',
      headerName: 'Customer',
      width: 150,
      valueGetter: (params) => params.row.customerName || params.row.customer?.name || ''
    },
    {
      field: 'orderNumber',
      headerName: 'Order #',
      width: 120,
      valueGetter: (params) => params.row.orderNumber || params.row.order?.orderNumber || ''
    },
    { field: 'paymentDate', headerName: 'Date', width: 110 },
    {
      field: 'amount',
      headerName: 'Amount',
      width: 120,
      renderCell: (params) => `₹${params.value?.toLocaleString() || '0'}`,
    },
    {
      field: 'paymentMode',
      headerName: 'Mode',
      width: 110,
      renderCell: (params) => getModeLabel(params.value),
    },
    {
      field: 'paymentType',
      headerName: 'Type',
      width: 120,
      renderCell: (params) => getTypeLabel(params.value),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 110,
      renderCell: (params) => (
        <Chip
          label={params.value}
          color={getStatusColor(params.value)}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 100,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title="View">
          <IconButton
            size="small"
            onClick={() => handleViewPayment(params.row)}
          >
            <ViewIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Page Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Payments
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Track incoming payments and advances
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('PAYMENT_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          New Payment
        </Button>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.primary.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Payments
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.primary.main }}>
                ₹{totalPayments.toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.success.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Completed
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.success.main }}>
                {completedPayments}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.warning.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Pending
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.warning.main }}>
                {pendingPayments}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                This Month
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {thisMonthPayments}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2 }}>
        <TextField
          fullWidth
          placeholder="Search payments..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          InputProps={{
            startAdornment: <SearchIcon sx={{ mr: 1, color: theme.palette.text.secondary }} />,
          }}
          size="small"
        />
      </Paper>

      {/* Data Grid */}
      <Paper sx={{ height: isMobile ? 400 : 500, width: '100%' }}>
        <DataGrid
          rows={payments}
          columns={columns}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          pageSizeOptions={[5, 10, 25]}
          loading={loading}
          disableColumnMenu
          density={isMobile ? 'compact' : 'standard'}
          sx={{
            '& .MuiDataGrid-root': { border: 'none' },
            '& .MuiDataGrid-cell': { borderBottom: `1px solid ${theme.palette.divider}` },
          }}
        />
      </Paper>

      {/* Create/Edit Payment Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingId ? 'Edit Payment' : 'New Payment'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller
            name="paymentNumber"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Payment Number"
                error={!!errors.paymentNumber}
                helperText={errors.paymentNumber?.message}
                disabled={!!editingId}
              />
            )}
          />

          <Controller
            name="direction"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Direction"
                select
                fullWidth
                error={!!errors.direction}
                helperText={errors.direction?.message}
              >
                {PAYMENT_DIRECTIONS.map((dir) => (
                  <MenuItem key={dir} value={dir}>
                    {dir === 'INCOMING' ? 'Incoming (from customer)' : 'Outgoing (to supplier)'}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />

          {watchedDirection === 'OUTGOING' ? (
            <Controller
              name="supplierId"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Supplier"
                  select
                  fullWidth
                  required={watchedDirection === 'OUTGOING'}
                >
                  {suppliers.map((sup) => (
                    <MenuItem key={sup.id} value={sup.id}>
                      {sup.supplierCode} - {sup.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
          ) : (
            <Controller
              name="customerId"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Customer"
                  select
                  fullWidth
                  required
                  error={!!errors.customerId}
                  helperText={errors.customerId?.message}
                >
                  {customers.map((cust) => (
                    <MenuItem key={cust.id} value={cust.id}>
                      {cust.customerCode} - {cust.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
          )}

          <Controller
            name="orderId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Order (Optional)"
                select
                fullWidth
              >
                <MenuItem value="">-- None --</MenuItem>
                {orders
                  .filter((ord) =>
                    watchedCustomerId
                      ? ord.customerId === Number(watchedCustomerId) || ord.customer?.id === Number(watchedCustomerId)
                      : true
                  )
                  .map((ord) => (
                    <MenuItem key={ord.id} value={ord.id}>
                      {ord.orderNumber} - ₹{ord.totalAmount?.toLocaleString()}
                    </MenuItem>
                  ))}
              </TextField>
            )}
          />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="paymentDate"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Payment Date"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.paymentDate}
                    helperText={errors.paymentDate?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="amount"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Amount (₹)"
                    type="number"
                    fullWidth
                    InputProps={{
                      startAdornment: <InputAdornment position="start">₹</InputAdornment>,
                    }}
                    error={!!errors.amount}
                    helperText={errors.amount?.message}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="paymentMode"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Payment Mode"
                    select
                    fullWidth
                    error={!!errors.paymentMode}
                    helperText={errors.paymentMode?.message}
                  >
                    {PAYMENT_MODES.map((mode) => (
                      <MenuItem key={mode} value={mode}>
                        {getModeLabel(mode)}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="paymentType"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Payment Type"
                    select
                    fullWidth
                    error={!!errors.paymentType}
                    helperText={errors.paymentType?.message}
                  >
                    {PAYMENT_TYPES.map((type) => (
                      <MenuItem key={type} value={type}>
                        {getTypeLabel(type)}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
          </Grid>

          <Controller
            name="referenceNumber"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Reference Number"
                fullWidth
                helperText="Transaction/UTR number (optional)"
              />
            )}
          />

          <Controller
            name="remarks"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Remarks"
                multiline
                rows={2}
                fullWidth
              />
            )}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmit(onSubmit)}
            disabled={loading}
          >
            {editingId ? 'Update' : 'Create Payment'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* View Payment Dialog */}
      <Dialog open={viewDialog} onClose={handleCloseViewDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>Payment Details</DialogTitle>
        {selectedPayment && (
          <DialogContent sx={{ pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Payment Number
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedPayment.paymentNumber}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Customer
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedPayment.customerName || selectedPayment.customer?.name}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Order
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedPayment.orderNumber || selectedPayment.order?.orderNumber || '-'}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Amount
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, color: theme.palette.primary.main }}>
                  ₹{selectedPayment.amount?.toLocaleString()}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Date
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedPayment.paymentDate}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Mode
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {getModeLabel(selectedPayment.paymentMode)}
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Status
                </Typography>
                <Box sx={{ mt: 0.5 }}>
                  <Chip
                    label={selectedPayment.status}
                    color={getStatusColor(selectedPayment.status)}
                    size="small"
                    variant="outlined"
                  />
                </Box>
              </Grid>
              {selectedPayment.remarks && (
                <Grid item xs={12}>
                  <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                    Remarks
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {selectedPayment.remarks}
                  </Typography>
                </Grid>
              )}
            </Grid>
          </DialogContent>
        )}
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseViewDialog}>Close</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default PaymentsPage;
