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
  const [totalRows, setTotalRows] = useState(0);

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
  const watchedOrderId = useWatch({ control, name: 'orderId' });
  const watchedAmount = useWatch({ control, name: 'amount' });

  // Max payable for the selected order. The backend counts only COMPLETED payments,
  // and this form always submits COMPLETED, so when editing the amount in the form is
  // already inside the order's paid total and must be added back (server excludes it).
  const selectedOrder = orders.find((o) => String(o.id) === String(watchedOrderId));
  const orderBalance = selectedOrder
    ? (Number.isFinite(Number(selectedOrder.balanceAmount))
        ? Number(selectedOrder.balanceAmount)
        : Math.max(0, Number(selectedOrder.totalAmount) || 0))
    : null;
  const maxPayable = orderBalance == null
    ? null
    : orderBalance + (editingId ? (Number(watchedAmount) || 0) : 0);
  const overPaying = maxPayable != null && (Number(watchedAmount) || 0) > maxPayable;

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
        const data = response.data?.data || {};
        setPayments(data.content || []);
        setTotalRows(data.totalElements || 0);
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
      // Client-side pre-block for overpayment (the backend enforces this authoritatively).
      if (overPaying) {
        enqueueSnackbar(`Payment exceeds the order balance — max payable ₹${maxPayable.toLocaleString('en-IN')}`, { variant: 'error' });
        return;
      }
      setLoading(true);
      // Backend binds the Payment entity directly (numeric Long ids, enum strings).
      // Blank string ids would fail deserialization — normalize to null.
      const isOutgoing = data.direction === 'OUTGOING';
      const payload = {
        ...data,
        customerId: !isOutgoing && data.customerId !== '' && data.customerId != null ? Number(data.customerId) : null,
        supplierId: isOutgoing && data.supplierId !== '' && data.supplierId != null ? Number(data.supplierId) : null,
        orderId: data.orderId !== '' && data.orderId != null ? Number(data.orderId) : null,
        amount: Number(data.amount) || 0,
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
      const resData = response.data?.data || {};
      setPayments(resData.content || []);
      setTotalRows(resData.totalElements || 0);
    } catch (error) {
      const errMsg = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to save payment';
      enqueueSnackbar(errMsg, { variant: 'error', autoHideDuration: 6000 });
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
          onChange={(e) => {
            setSearchText(e.target.value);
            setPaginationModel((m) => ({ ...m, page: 0 }));
          }}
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
          paginationMode="server"
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          rowCount={totalRows}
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
                  .map((ord) => {
                    const total = Number(ord.totalAmount) || 0;
                    const balance = Number(ord.balanceAmount);
                    const isBal = Number.isFinite(balance) ? balance : Math.max(0, total);
                    const label = isBal > 0
                      ? `${ord.orderNumber} - ₹${total.toLocaleString('en-IN')} (balance ₹${isBal.toLocaleString('en-IN')})`
                      : `${ord.orderNumber} - ₹${total.toLocaleString('en-IN')} (settled)`;
                    return (
                      <MenuItem key={ord.id} value={ord.id}>
                        {label}
                      </MenuItem>
                    );
                  })}
              </TextField>
            )}
          />
          {selectedOrder && (
            <Typography variant="caption" sx={{ color: overPaying ? theme.palette.error.main : theme.palette.text.secondary, fontWeight: 600 }}>
              {orderBalance > 0
                ? `Outstanding balance ₹${orderBalance.toLocaleString('en-IN')} — you can pay up to ${maxPayable ? `₹${maxPayable.toLocaleString('en-IN')}` : '₹0'}`
                : 'This order is fully settled'}
            </Typography>
          )}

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
                    error={!!errors.amount || overPaying}
                    helperText={
                      overPaying
                        ? `Exceeds order balance — max payable ₹${maxPayable.toLocaleString('en-IN')}`
                        : errors.amount?.message
                    }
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
