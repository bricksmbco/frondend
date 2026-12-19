import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Select,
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
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  ShoppingCart as OrderIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { orderApi, customerApi, productApi, inventoryApi } from '../services/api';

const orderSchema = yup.object({
  orderNumber: yup.string().required('Order number is required').max(50),
  customerId: yup.string().required('Customer is required'),
  orderDate: yup.string().required('Order date is required'),
  remarks: yup.string().max(500).notRequired(),
});

// Backend order statuses (SalesOrder.OrderStatus)
const STATUS_COLORS = {
  CREATED: 'default',
  CONFIRMED: 'info',
  PARTIALLY_PAID: 'warning',
  PAID: 'primary',
  DISPATCHED: 'secondary',
  COMPLETED: 'success',
  CANCELLED: 'error',
};

const today = () => new Date().toISOString().slice(0, 10);

const newOrderNumber = () => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `ORD-${d}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

const DEFAULT_BRICKS_PER_TROLLEY = 1500;

// Bricks are always billed pro-rata: amount = bricks × (ratePerTrolley ÷ bricksPerTrolley).
// A trolley carrying only 1000 of its 1500 bricks bills as 1000 bricks — never rounded up.
const amountForItem = (product, bricks, rate) => {
  const bpt = Number(product?.bricksPerTrolley) || DEFAULT_BRICKS_PER_TROLLEY;
  const n = Number(bricks) || 0;
  const r = Number(rate) || 0;
  return Number(((n * r) / bpt).toFixed(2));
};

export const OrdersPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [orders, setOrders] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(false);
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });

  // Reference data
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [stockRows, setStockRows] = useState([]);

  // Create dialog
  const [openDialog, setOpenDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [itemRows, setItemRows] = useState([]);
  const [itemError, setItemError] = useState('');

  // View / delete
  const [viewOrder, setViewOrder] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(orderSchema),
    defaultValues: {
      orderNumber: newOrderNumber(),
      customerId: '',
      orderDate: today(),
      remarks: '',
    },
  });

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await orderApi.getAll(paginationModel.page, paginationModel.pageSize);
      const data = res.data?.data || {};
      setOrders(data.content || []);
      setTotalRows(data.totalElements || 0);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load orders', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel, enqueueSnackbar]);

  const loadReferences = useCallback(async () => {
    try {
      const custRes = await customerApi.getAll(0, 100, '', true);
      setCustomers(custRes.data?.data?.content || []);
    } catch (error) {
      // Non-critical: customer dropdown will be empty
    }
    try {
      const prodRes = await productApi.getAll({ activeOnly: true });
      setProducts(prodRes.data?.data || []);
    } catch (error) {
      // Non-critical
    }
    try {
      const stockRes = await inventoryApi.getStocks(0, 200);
      setStockRows(stockRes.data?.data?.content || []);
    } catch (error) {
      // Non-critical
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    loadReferences();
  }, [loadReferences]);

  // ---- Item rows ----

  const handleOpenCreate = () => {
    reset({
      orderNumber: newOrderNumber(),
      customerId: '',
      orderDate: today(),
      remarks: '',
    });
    setItemRows([]);
    setItemError('');
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    reset();
    setItemRows([]);
    setItemError('');
  };

  const updateItemRow = (index, patch) => {
    setItemRows((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    setItemError('');
  };

  const addItemRow = () => {
    setItemRows((rows) => [...rows, { key: Date.now(), productId: '', quantityBricks: '', ratePerTrolley: '' }]);
  };

  const removeItemRow = (index) => {
    setItemRows((rows) => rows.filter((_, i) => i !== index));
    setItemError('');
  };

  const handleProductSelect = (index, productId) => {
    const product = products.find((p) => String(p.id) === String(productId));
    const patch = { productId };
    if (product?.currentPricePerTrolley != null && !itemRows[index]?.ratePerTrolley) {
      patch.ratePerTrolley = product.currentPricePerTrolley;
    }
    updateItemRow(index, patch);
  };

  const itemAmounts = useMemo(
    () =>
      itemRows.map((r) => {
        const product = products.find((p) => String(p.id) === String(r.productId));
        return amountForItem(product, r.quantityBricks, r.ratePerTrolley);
      }),
    [itemRows, products]
  );

  const computedTotal = useMemo(
    () => itemAmounts.reduce((sum, a) => sum + a, 0),
    [itemAmounts]
  );

  const validateItems = () => {
    if (itemRows.length === 0) return 'Add at least one order item';
    for (const row of itemRows) {
      if (!row.productId) return 'Every item needs a product';
      if (row.quantityBricks === '' || Number(row.quantityBricks) <= 0) return 'Quantity in bricks must be a positive number';
      if (row.ratePerTrolley === '' || Number(row.ratePerTrolley) <= 0) return 'Rate per trolley is required on every item';
    }
    return '';
  };

  const onSubmit = async (data) => {
    const itemErr = validateItems();
    if (itemErr) {
      setItemError(itemErr);
      return;
    }
    try {
      setSaving(true);
      await orderApi.create({
        orderNumber: data.orderNumber,
        customerId: Number(data.customerId),
        orderDate: data.orderDate,
        remarks: data.remarks || null,
        // totalAmount is NOT sent — the backend computes it as Σ bricks × (rate ÷ bricksPerTrolley)
        items: itemRows.map((r) => {
          const product = products.find((p) => String(p.id) === String(r.productId));
          const bpt = product?.bricksPerTrolley ?? DEFAULT_BRICKS_PER_TROLLEY;
          const computedTrolleys = r.quantityBricks !== '' && r.quantityBricks !== null
            ? Number((Number(r.quantityBricks) / bpt).toFixed(2))
            : null;
          return {
            productId: Number(r.productId),
            quantityBricks: Number(r.quantityBricks),
            quantityTrolleys: computedTrolleys,
            ratePerTrolley: Number(r.ratePerTrolley),
          };
        }),
      });
      enqueueSnackbar('Order created successfully', { variant: 'success' });
      handleCloseDialog();
      loadOrders();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to create order', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // ---- Delete ----

  const confirmDelete = async () => {
    try {
      setSaving(true);
      await orderApi.delete(deletingOrder.id);
      enqueueSnackbar('Order deleted successfully', { variant: 'success' });
      setDeleteDialogOpen(false);
      setDeletingOrder(null);
      loadOrders();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete order', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // ---- Grid ----

  const columns = [
    { field: 'orderNumber', headerName: 'Order #', width: 160 },
    {
      field: 'customer',
      headerName: 'Customer',
      width: 180,
      renderCell: (params) => params.row.customer?.name || '-',
    },
    { field: 'orderDate', headerName: 'Order Date', width: 120 },
    {
      field: 'totalAmount',
      headerName: 'Total',
      width: 120,
      renderCell: (params) => `₹${(params.row.totalAmount ?? 0).toLocaleString()}`,
    },
    {
      field: 'advanceAmount',
      headerName: 'Received',
      width: 120,
      renderCell: (params) => `₹${(params.row.advanceAmount ?? 0).toLocaleString()}`,
    },
    {
      field: 'balanceAmount',
      headerName: 'Balance',
      width: 120,
      renderCell: (params) => `₹${(params.row.balanceAmount ?? 0).toLocaleString()}`,
    },
    {
      field: 'delivery',
      headerName: 'Delivery (bricks)',
      width: 170,
      sortable: false,
      renderCell: (params) => {
        const ordered = Number(params.row.orderedBricks ?? 0);
        const delivered = Number(params.row.deliveredBricks ?? 0);
        if (ordered === 0) return <Typography variant="body2" color="text.secondary">—</Typography>;
        const remaining = Math.max(0, ordered - delivered);
        return (
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {delivered.toLocaleString()} / {ordered.toLocaleString()}
            </Typography>
            <Typography variant="caption" sx={{ color: remaining === 0 ? 'success.main' : 'text.secondary' }}>
              {remaining === 0 ? 'Fully delivered' : `${remaining.toLocaleString()} bricks left`}
            </Typography>
          </Box>
        );
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 130,
      renderCell: (params) => (
        <Chip
          label={params.value}
          color={STATUS_COLORS[params.value] || 'default'}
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
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title="View details">
            <IconButton
              size="small"
              color="primary"
              onClick={(e) => {
                e.stopPropagation();
                setViewOrder(params.row);
              }}
            >
              <ViewIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              color="error"
              onClick={(e) => {
                e.stopPropagation();
                setDeletingOrder(params.row);
                setDeleteDialogOpen(true);
              }}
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
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <OrderIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
              Orders
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
              Customer orders — total amount is computed from items: bricks × (rate per trolley ÷ bricks per trolley)
            </Typography>
          </Box>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleOpenCreate}
          disabled={!hasEntitlement('ORDER_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Create Order
        </Button>
      </Box>

      {/* KPI strip (derived from the loaded page) */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Orders (server total)
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{totalRows}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Open value (balance on this page)
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                ₹{orders.reduce((sum, o) => sum + Number(o.balanceAmount || 0), 0).toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Collected (received on this page)
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                ₹{orders.reduce((sum, o) => sum + Number(o.advanceAmount || 0), 0).toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Data Grid */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
        <Box sx={{ height: isMobile ? 400 : 560, px: 2, pb: 2, pt: 2 }}>
          <DataGrid
            rows={orders}
            columns={columns}
            paginationMode="server"
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            pageSizeOptions={[5, 10, 25]}
            rowCount={totalRows}
            loading={loading}
            disableColumnMenu
            density={isMobile ? 'compact' : 'standard'}
            getRowId={(row) => row.id}
            sx={{
              border: 'none',
              '& .MuiDataGrid-columnHeaders': { fontWeight: 600, bgcolor: 'grey.50' },
              '& .MuiDataGrid-cell': { borderBottom: '1px solid', borderColor: 'divider' },
            }}
          />
          {!loading && orders.length === 0 && (
            <Box sx={{ p: 2, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No orders yet. Create one to get started.
              </Typography>
            </Box>
          )}
        </Box>
      </Paper>

      {/* Create Order Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth fullScreen={isMobile}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogTitle>Create New Order</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={5}>
                <Controller
                  name="orderNumber"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Order Number"
                      required
                      error={!!errors.orderNumber}
                      helperText={errors.orderNumber?.message || 'Auto-generated; editable if you use your own scheme'}
                    />
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={7}>
                <Controller
                  name="customerId"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Customer"
                      select
                      required
                      error={!!errors.customerId}
                      helperText={errors.customerId?.message || (customers.length === 0 ? 'Loading customers…' : 'No active customers found')}
                    >
                      {customers.map((c) => (
                        <MenuItem key={c.id} value={String(c.id)}>
                          {c.customerCode} — {c.name}
                        </MenuItem>
                      ))}
                      {customers.length === 0 && <MenuItem disabled value="">Loading…</MenuItem>}
                    </TextField>
                  )}
                />
              </Grid>
            </Grid>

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

            {/* Order items — total is computed live, never hand-typed */}
            <Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  Order Items
                </Typography>
                <Button size="small" onClick={addItemRow} startIcon={<AddIcon />}>
                  Add Item
                </Button>
              </Box>
              {itemRows.length === 0 && (
                <Typography variant="caption" color="text.secondary">
                  Add at least one item — product, quantity in bricks, and rate per trolley.
                </Typography>
              )}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {itemRows.map((row, idx) => {
                  const product = products.find((p) => String(p.id) === String(row.productId));
                  const bpt = product?.bricksPerTrolley ?? DEFAULT_BRICKS_PER_TROLLEY;
                  const computedTrolleys = row.quantityBricks !== '' && row.quantityBricks !== null
                    ? Number((Number(row.quantityBricks) / bpt).toFixed(2))
                    : '';
                  const availableStock = product
                    ? stockRows
                        .filter((s) => (s.productId ?? s.product?.id) === product.id)
                        .reduce((sum, s) => sum + Number(s.quantityBricks ?? 0), 0)
                    : 0;
                  return (
                    <Paper key={row.key} elevation={1} sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      <Grid container spacing={2} alignItems="flex-end">
                        <Grid item xs={12} sm={4}>
                          <Select
                            fullWidth
                            size="small"
                            value={row.productId}
                            onChange={(e) => handleProductSelect(idx, e.target.value)}
                            label="Product"
                          >
                            <MenuItem value="">Select product…</MenuItem>
                            {products.map((p) => (
                              <MenuItem key={p.id} value={String(p.id)}>
                                {p.name} ({p.bricksPerTrolley ?? DEFAULT_BRICKS_PER_TROLLEY}/trolley)
                                {p.currentPricePerTrolley != null ? ` · ₹${p.currentPricePerTrolley}/trolley` : ''}
                                {availableStock > 0 ? ` · ${availableStock.toLocaleString()} avail` : ' · out of stock'}
                              </MenuItem>
                            ))}
                          </Select>
                        </Grid>
                        <Grid item xs={6} sm={2}>
                          <TextField
                            fullWidth
                            size="small"
                            type="number"
                            min={1}
                            value={row.quantityBricks}
                            onChange={(e) => updateItemRow(idx, { quantityBricks: e.target.value })}
                            placeholder="Bricks"
                            label="Bricks"
                            required
                          />
                        </Grid>
                        <Grid item xs={6} sm={2}>
                          <TextField
                            fullWidth
                            size="small"
                            type="number"
                            value={computedTrolleys}
                            disabled
                            label="Trolleys (calc)"
                            InputProps={{ style: { backgroundColor: 'rgba(0,0,0,0.04)' } }}
                          />
                        </Grid>
                        <Grid item xs={6} sm={2}>
                          <TextField
                            fullWidth
                            size="small"
                            type="number"
                            min={0}
                            step={0.01}
                            value={row.ratePerTrolley}
                            onChange={(e) => updateItemRow(idx, { ratePerTrolley: e.target.value })}
                            placeholder="Rate/trolley"
                            label="Rate per trolley (₹)"
                            required
                          />
                        </Grid>
                        <Grid item xs={6} sm={1} sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-end', minHeight: 56 }}>
                          <IconButton size="small" color="error" onClick={() => removeItemRow(idx)} aria-label="Remove item" sx={{ mt: 1 }}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Grid>
                      </Grid>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 0.5, borderTop: 1, borderColor: 'divider' }}>
                        <Typography variant="caption" color="text.secondary">
                          {product ? `₹${Number(product.currentPricePerTrolley || 0).toLocaleString()}/trolley ÷ ${bpt} = ₹${(Number(product.currentPricePerTrolley || 0) / bpt).toFixed(2)}/brick` : ''}
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          = ₹{itemAmounts[idx]?.toLocaleString()}
                        </Typography>
                      </Box>
                    </Paper>
                  );
                })}
              </Box>
              {itemRows.length > 0 && (
                <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'flex-end', gap: 2, alignItems: 'baseline' }}>
                  <Typography variant="body2" color="text.secondary">
                    Price per brick = rate ÷ bricks per trolley, billed on exact bricks
                  </Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Total: ₹{computedTotal.toLocaleString()}
                  </Typography>
                </Box>
              )}
              {itemError && (
                <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
                  {itemError}
                </Typography>
              )}
            </Box>

            <Controller
              name="remarks"
              control={control}
              render={({ field }) => (
                <TextField {...field} label="Remarks" multiline rows={2} error={!!errors.remarks} helperText={errors.remarks?.message} />
              )}
            />
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button type="button" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" loading={saving}>
              Create Order
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* View Order Dialog */}
      <Dialog open={!!viewOrder} onClose={() => setViewOrder(null)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>Order Details</DialogTitle>
        {viewOrder && (
          <DialogContent sx={{ pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Order Number
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewOrder.orderNumber}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Customer
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewOrder.customer?.name || '-'}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Order Date
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewOrder.orderDate}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Status
                </Typography>
                <Box sx={{ mt: 0.5 }}>
                  <Chip
                    label={viewOrder.status}
                    color={STATUS_COLORS[viewOrder.status] || 'default'}
                    size="small"
                    variant="outlined"
                  />
                </Box>
              </Grid>
              <Grid item xs={12} sm={4}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Total
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  ₹{(viewOrder.totalAmount ?? 0).toLocaleString()}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={4}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Received
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  ₹{(viewOrder.advanceAmount ?? 0).toLocaleString()}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={4}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Balance
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  ₹{(viewOrder.balanceAmount ?? 0).toLocaleString()}
                </Typography>
              </Grid>
            </Grid>

            {(viewOrder.items?.length ?? 0) > 0 && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                  Items
                </Typography>
                {viewOrder.items.map((item, i) => (
                  <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" sx={{ flex: 1 }}>
                      {item.product?.name || `Product #${item.productId}`} · {item.quantityBricks?.toLocaleString()} bricks
                    </Typography>
                    <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
                      @ ₹{Number(item.ratePerTrolley ?? 0).toLocaleString()}/trolley → ₹{Number(item.amount ?? 0).toLocaleString()}
                    </Typography>
                  </Box>
                ))}
                <Box sx={{ mt: 1, display: 'flex', justifyContent: 'flex-end' }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Total: ₹{(viewOrder.totalAmount ?? 0).toLocaleString()}
                  </Typography>
                </Box>
              </Box>
            )}
            {viewOrder.remarks && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Remarks
                </Typography>
                <Typography variant="body2">{viewOrder.remarks}</Typography>
              </Box>
            )}
          </DialogContent>
        )}
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setViewOrder(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false);
          setDeletingOrder(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Order</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Delete order <strong>{deletingOrder?.orderNumber}</strong>? Orders that have dispatches or
            payments cannot be deleted — the backend will reject it.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => {
              setDeleteDialogOpen(false);
              setDeletingOrder(null);
            }}
            color="inherit"
          >
            Cancel
          </Button>
          <Button onClick={confirmDelete} color="error" variant="contained" loading={saving}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default OrdersPage;
