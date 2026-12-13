import React, { useState, useEffect, useCallback } from 'react';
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
import { customerApi, orderApi, productApi } from '../services/api';

const orderSchema = yup.object({
  orderNumber: yup.string().required('Order number is required').max(50),
  customerId: yup.string().required('Customer is required'),
  orderDate: yup.date().required('Order date is required'),
  status: yup.string().optional(),
  remarks: yup.string().max(500).optional(),
});

const ORDER_STATUSES = [
  'CREATED', 'CONFIRMED', 'PARTIALLY_PAID', 'PAID', 'DISPATCHED', 'COMPLETED', 'CANCELLED'
];

const getStatusColor = (status) => {
  switch (status) {
    case 'COMPLETED':
    case 'PAID':
      return 'success';
    case 'CONFIRMED':
    case 'PARTIALLY_PAID':
      return 'info';
    case 'DISPATCHED':
      return 'warning';
    case 'CREATED':
      return 'default';
    case 'CANCELLED':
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
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [viewDialog, setViewDialog] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [products, setProducts] = useState([]);
  const [orderItems, setOrderItems] = useState([]);
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 10,
    page: 0,
  });
  const [totalRows, setTotalRows] = useState(0);

  // Load products for the order line-items editor
  useEffect(() => {
    const loadProducts = async () => {
      try {
        const res = await productApi.getAll({ activeOnly: true });
        setProducts(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (error) {
        console.error('Failed to load products:', error);
      }
    };
    loadProducts();
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await orderApi.getAll(paginationModel.page, paginationModel.pageSize, searchText);
      const data = res.data?.data || {};
      const content = data.content || [];
      setTotalRows(data.totalElements || 0);
      // Flatten the customer name for the data grid
      const formattedOrders = content.map(o => ({
        ...o,
        customerName: o.customer?.name || 'Unknown'
      }));
      setOrders(formattedOrders);
    } catch (error) {
      enqueueSnackbar('Failed to load orders', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, searchText, enqueueSnackbar]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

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

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(orderSchema),
    defaultValues: {
      orderNumber: '',
      customerId: '',
      orderDate: new Date().toISOString().split('T')[0],
      totalAmount: 0,
      status: 'CREATED',
      remarks: '',
    },
  });

  const updateOrderItemRow = (idx, field, value) => {
    setOrderItems((prev) => prev.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [field]: value };

      if (field === 'quantityTrolleys') {
        const product = products.find(p => p.id === Number(updated.productId));
        const bpt = product?.bricksPerTrolley || 1500;
        updated.quantityBricks = value ? Math.round(Number(value) * bpt) : '';
      }

      return updated;
    }));

    // When product changes, auto-fill rate and default quantities from the product's current price
    if (field === 'productId' && value) {
      const product = products.find(p => p.id === Number(value));
      const price = product?.currentPricePerTrolley;
      const bpt = product?.bricksPerTrolley || 1500;
      if (price != null) {
        setOrderItems((prev) => prev.map((item, i) => i === idx ? {
          ...item,
          ratePerTrolley: price,
          quantityTrolleys: item.quantityTrolleys || 1,
          quantityBricks: item.quantityBricks || bpt,
        } : item));
      }
    }
  };

  const addOrderItemRow = () => {
    const firstProduct = products[0]?.id || '';
    const firstPrice = products[0]?.currentPricePerTrolley ?? '';
    const defaultTrolleys = 1; // Default to 1 trolley
    const defaultBricks = products[0]?.bricksPerTrolley ? products[0].bricksPerTrolley * defaultTrolleys : '';
    setOrderItems((prev) => [
      ...prev,
      {
        productId: firstProduct,
        quantityBricks: defaultBricks,
        quantityTrolleys: defaultTrolleys,
        ratePerTrolley: firstPrice,
      },
    ]);
  };

  const removeOrderItemRow = (idx) => setOrderItems((prev) => prev.filter((_, i) => i !== idx));

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      if (editingId) {
        // Update status only for now as per current backend implementation
        await orderApi.updateStatus(editingId, data.status);
        enqueueSnackbar('Order status updated successfully', { variant: 'success' });
      } else {
        const payload = { ...data, customerId: Number(data.customerId) };
        delete payload.totalAmount; // let backend compute it from items
        if (orderItems.length) {
          payload.items = orderItems.map((it) => ({
            productId: Number(it.productId),
            quantityBricks: Number(it.quantityBricks),
            quantityTrolleys: it.quantityTrolleys ? Number(it.quantityTrolleys) : undefined,
            ratePerTrolley: Number(it.ratePerTrolley),
          })).filter((it) => it.productId && it.quantityBricks);
        }
        await orderApi.create(payload);
        enqueueSnackbar('Order created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
      setOrderItems([]);
      loadOrders();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save order', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (order = null) => {
    if (order) {
      setEditingId(order.id);
      setOrderItems((order.items || []).map((it) => ({
        productId: it.product?.id ?? it.productId ?? '',
        quantityBricks: it.quantityBricks,
        quantityTrolleys: it.quantityTrolleys,
        ratePerTrolley: it.ratePerTrolley,
      })));
      reset(order);
    } else {
      setOrderItems([]);
      reset();
      setEditingId(null);
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    reset();
    setEditingId(null);
    setOrderItems([]);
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

  const confirmDelete = async () => {
    try {
      setLoading(true);
      await orderApi.delete(deletingId);
      enqueueSnackbar('Order deleted successfully', { variant: 'success' });
      loadOrders();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete order', { variant: 'error' });
    } finally {
      setLoading(false);
      setDeleteDialogOpen(false);
      setDeletingId(null);
    }
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const columns = [
    { field: 'orderNumber', headerName: 'Order #', width: 120, getRowId: (row) => row.id },
    { field: 'customerName', headerName: 'Customer', width: 150, getRowId: (row) => row.id },
    { field: 'orderDate', headerName: 'Order Date', width: 120, getRowId: (row) => row.id },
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
      <Paper sx={{ height: isMobile ? 400 : 600, width: '100%' }}>
        <DataGrid
          rows={orders}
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
            name="orderNumber"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Order Number"
                error={!!errors.orderNumber}
                helperText={errors.orderNumber?.message}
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
          </Grid>

          {/* Computed Total Amount (read-only) */}
          <Box sx={{ mb: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
              Total Amount
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, color: theme.palette.primary.main }}>
              ₹{orderItems.reduce((sum, it) => {
                const qty = Number(it.quantityBricks) || 0;
                const rate = Number(it.ratePerTrolley) || 0;
                return sum + qty * (rate / 1500);
              }, 0).toLocaleString('en-IN')}
            </Typography>
          </Box>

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
            name="remarks"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Remarks"
                multiline
                rows={3}
                error={!!errors.remarks}
                helperText={errors.remarks?.message}
              />
            )}
          />

          <Box sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Order Items ({orderItems.length}){editingId ? ' (read-only)' : ''}
              </Typography>
              {!editingId && (
                <Button size="small" startIcon={<AddIcon />} onClick={addOrderItemRow} disabled={!products.length}>
                  Add Item
                </Button>
              )}
            </Box>
            {orderItems.length === 0 && (
              <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
                {editingId
                  ? 'This order has no line items.'
                  : 'Optional — add line items so the order total is computed from product rates.'}
              </Typography>
            )}
            {orderItems.map((it, idx) => (
              <Grid key={idx} container spacing={1} sx={{ mb: 1, alignItems: 'center' }}>
                <Grid item xs={12} sm={4}>
                  <TextField
                    select
                    size="small"
                    label="Product"
                    fullWidth
                    disabled={!!editingId}
                    value={it.productId}
                    onChange={(e) => updateOrderItemRow(idx, 'productId', e.target.value)}
                  >
                    {products.map((pr) => (
                      <MenuItem key={pr.id} value={pr.id}>{pr.name}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={5} sm={2.5}>
                  <TextField
                    size="small"
                    label="Bricks"
                    type="number"
                    fullWidth
                    disabled={!!editingId}
                    value={it.quantityBricks}
                    onChange={(e) => updateOrderItemRow(idx, 'quantityBricks', e.target.value)}
                  />
                </Grid>
                <Grid item xs={5} sm={2.5}>
                  <TextField
                    size="small"
                    label="Rate/Trolley"
                    type="number"
                    fullWidth
                    disabled={!!editingId}
                    value={it.ratePerTrolley}
                    onChange={(e) => updateOrderItemRow(idx, 'ratePerTrolley', e.target.value)}
                  />
                </Grid>
                <Grid item xs={5} sm={2.5}>
                  <TextField
                    size="small"
                    label="Trolleys"
                    type="number"
                    fullWidth
                    disabled={!!editingId}
                    value={it.quantityTrolleys}
                    onChange={(e) => updateOrderItemRow(idx, 'quantityTrolleys', e.target.value)}
                  />
                </Grid>
                {!editingId && (
                  <>
                    <Grid item xs={7} sm={0.5} sx={{ display: { xs: 'block', sm: 'none' }, justifyContent: 'flex-end' }}>
                      <IconButton size="small" color="error" onClick={() => removeOrderItemRow(idx)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Grid>
                    <Grid item xs={0} sm={0.5} sx={{ display: { xs: 'none', sm: 'flex' }, justifyContent: 'flex-end', alignItems: 'center' }}>
                      <IconButton size="small" color="error" onClick={() => removeOrderItemRow(idx)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Grid>
                  </>
                )}
              </Grid>
            ))}
          </Box>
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
                  Order Number
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedOrder.orderNumber}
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
                  Remarks
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedOrder.remarks || '—'}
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
