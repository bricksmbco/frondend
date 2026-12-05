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
  
  MenuItem,
  
  
  
  
  
  
  
  Chip,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { customerApi } from '../services/api';

const orderSchema = yup.object({
  orderCode: yup.string().required('Order code is required').max(50),
  customerId: yup.string().required('Customer is required'),
  orderDate: yup.date().required('Order date is required'),
  deliveryDate: yup.date().required('Delivery date is required'),
  totalAmount: yup.number().min(0).required('Total amount is required'),
  status: yup.string().required('Status is required'),
  notes: yup.string().max(500),
});

const SAMPLE_ORDERS = [
  {
    id: 1,
    orderCode: 'ORD-001',
    customerId: 'CUST-001',
    customerName: 'ABC Construction',
    orderDate: '2026-09-15',
    deliveryDate: '2026-09-25',
    totalAmount: 450000,
    status: 'Completed',
    items: 2,
  },
  {
    id: 2,
    orderCode: 'ORD-002',
    customerId: 'CUST-002',
    customerName: 'XYZ Builders',
    orderDate: '2026-09-18',
    deliveryDate: '2026-09-28',
    totalAmount: 750000,
    status: 'Pending',
    items: 3,
  },
  {
    id: 3,
    orderCode: 'ORD-003',
    customerId: 'CUST-003',
    customerName: 'PQR Industries',
    orderDate: '2026-09-20',
    deliveryDate: '2026-10-05',
    totalAmount: 1200000,
    status: 'Processing',
    items: 4,
  },
];

const ORDER_STATUSES = ['Pending', 'Processing', 'Ready for Dispatch', 'Dispatched', 'Completed', 'Cancelled'];

const SAMPLE_CUSTOMERS = [
  { id: 'CUST-001', name: 'ABC Construction' },
  { id: 'CUST-002', name: 'XYZ Builders' },
  { id: 'CUST-003', name: 'PQR Industries' },
];

const getStatusColor = (status) => {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'Processing':
    case 'Ready for Dispatch':
      return 'info';
    case 'Dispatched':
      return 'warning';
    case 'Pending':
      return 'default';
    case 'Cancelled':
      return 'error';
    default:
      return 'default';
  }
};

export const OrdersPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [orders, setOrders] = useState(SAMPLE_ORDERS);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [viewDialog, setViewDialog] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 10,
    page: 0,
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(orderSchema),
    defaultValues: {
      orderCode: '',
      customerId: '',
      orderDate: '',
      deliveryDate: '',
      totalAmount: 0,
      status: 'Pending',
      notes: '',
    },
  });

  // Load customers from API for dropdown
  useEffect(() => {
    const loadCustomers = async () => {
      try {
        const res = await customerApi.getAll(0, 100, '', true);
        setCustomers(res.data?.data?.content || []);
      } catch (error) {
        console.error('Failed to load customers:', error);
      }
    };
    loadCustomers();
  }, []);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      if (editingId) {
        enqueueSnackbar('Order updated successfully', { variant: 'success' });
      } else {
        enqueueSnackbar('Order created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save order', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (order = null) => {
    if (order) {
      setEditingId(order.id);
      reset(order);
    } else {
      reset();
      setEditingId(null);
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    reset();
    setEditingId(null);
  };

  const handleViewOrder = (order) => {
    setSelectedOrder(order);
    setViewDialog(true);
  };

  const handleCloseViewDialog = () => {
    setViewDialog(false);
    setSelectedOrder(null);
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleDelete = (id) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    setOrders(orders.filter((o) => o.id !== deletingId));
    enqueueSnackbar('Order deleted successfully', { variant: 'success' });
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const columns = [
    { field: 'orderCode', headerName: 'Order #', width: 120, getRowId: (row) => row.id },
    { field: 'customerName', headerName: 'Customer', width: 150, getRowId: (row) => row.id },
    { field: 'orderDate', headerName: 'Order Date', width: 120, getRowId: (row) => row.id },
    { field: 'deliveryDate', headerName: 'Delivery Date', width: 130, getRowId: (row) => row.id },
    {
      field: 'totalAmount',
      headerName: 'Amount',
      width: 120,
      getRowId: (row) => row.id,
      renderCell: (params) => `₹${params.value?.toLocaleString()}`,
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 130,
      getRowId: (row) => row.id,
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
      width: 150,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="View">
            <IconButton
              size="small"
              onClick={() => handleViewOrder(params.row)}
            >
              <ViewIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit">
            <IconButton
              size="small"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('ORDER_UPDATE')}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              onClick={() => handleDelete(params.id)}
              disabled={!hasEntitlement('ORDER_UPDATE')}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Page Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Orders
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontWeight: 500 }}>
            Manage customer orders and delivery
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('ORDER_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Create Order
        </Button>
      </Box>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          placeholder="Search orders by order code or customer name..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          InputProps={{
            startAdornment: <SearchIcon sx={{ mr: 1, color: theme.palette.text.secondary }} />,
          }}
          size="small"
        />
      </Paper>

      {/* Data Grid */}
      <Paper sx={{ height: isMobile ? 400 : 600, width: '100%' }}>
        <DataGrid
          rows={orders}
          columns={columns}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          pageSizeOptions={[5, 10, 25]}
          loading={loading}
          disableColumnMenu
          density={isMobile ? 'compact' : 'standard'}
          sx={{
            '& .MuiDataGrid-root': {
              border: 'none',
            },
            '& .MuiDataGrid-cell': {
              borderBottom: `1px solid ${theme.palette.divider}`,
            },
          }}
        />
      </Paper>

      {/* Create/Edit Order Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingId ? 'Edit Order' : 'Create New Order'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller
            name="orderCode"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Order Code"
                error={!!errors.orderCode}
                helperText={errors.orderCode?.message}
                disabled={!!editingId}
              />
            )}
          />

          <Controller
            name="customerId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Customer"
                select
                error={!!errors.customerId}
                helperText={errors.customerId?.message}
              >
                {customers.map((customer) => (
                  <MenuItem key={customer.id} value={customer.id}>
                    {customer.customerCode} - {customer.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="orderDate"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Order Date"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.orderDate}
                    helperText={errors.orderDate?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="deliveryDate"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Delivery Date"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.deliveryDate}
                    helperText={errors.deliveryDate?.message}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Controller
            name="totalAmount"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Total Amount"
                type="number"
                error={!!errors.totalAmount}
                helperText={errors.totalAmount?.message}
              />
            )}
          />

          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Status"
                select
                error={!!errors.status}
                helperText={errors.status?.message}
              >
                {ORDER_STATUSES.map((status) => (
                  <MenuItem key={status} value={status}>
                    {status}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />

          <Controller
            name="notes"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Notes"
                multiline
                rows={3}
                error={!!errors.notes}
                helperText={errors.notes?.message}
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
            {editingId ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* View Order Dialog */}
      <Dialog open={viewDialog} onClose={handleCloseViewDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>Order Details</DialogTitle>
        {selectedOrder && (
          <DialogContent sx={{ pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Order Code
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedOrder.orderCode}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Customer
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedOrder.customerName}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Order Date
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedOrder.orderDate}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Delivery Date
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedOrder.deliveryDate}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Total Amount
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  ₹{selectedOrder.totalAmount?.toLocaleString()}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Status
                </Typography>
                <Box sx={{ mt: 0.5 }}>
                  <Chip
                    label={selectedOrder.status}
                    color={getStatusColor(selectedOrder.status)}
                    size="small"
                    variant="outlined"
                  />
                </Box>
              </Grid>
            </Grid>
          </DialogContent>
        )}
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseViewDialog}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={cancelDelete} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Order</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Are you sure you want to delete this order? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={cancelDelete} color="inherit">Cancel</Button>
          <Button onClick={confirmDelete} color="error" variant="contained">Delete</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default OrdersPage;
