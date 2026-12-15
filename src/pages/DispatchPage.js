import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  CircularProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  LocalShipping as ShippingIcon,
  Refresh as RefreshIcon,
  Visibility as ViewIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { DataGrid } from '@mui/x-data-grid';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { dispatchApi, orderApi, inventoryApi, productApi, vehicleApi, driverApi } from '../services/api';

// Backend DispatchStatus values (see Dispatch.DispatchStatus)
const DISPATCH_STATUSES = ['PLANNED', 'LOADING', 'DISPATCHED', 'DELIVERED', 'CANCELLED'];

const getStatusColor = (status) => {
  switch (status) {
    case 'PLANNED': return 'default';
    case 'LOADING': return 'warning';
    case 'DISPATCHED': return 'info';
    case 'DELIVERED': return 'success';
    case 'CANCELLED': return 'error';
    default: return 'default';
  }
};

const getStatusLabel = (status) =>
  ({ PLANNED: 'Planned', LOADING: 'Loading', DISPATCHED: 'Dispatched', DELIVERED: 'Delivered', CANCELLED: 'Cancelled' })[status] || status;

// Check if a status transition is legal from the current status
const canTransition = (from, to) => {
  return from === 'PLANNED' ? ['LOADING', 'CANCELLED'].includes(to) :
         from === 'LOADING' ? ['DISPATCHED', 'CANCELLED'].includes(to) :
         from === 'DISPATCHED' ? to === 'DELIVERED' : false;
};

// Order statuses from which a dispatch can be raised.
const DISPATCHABLE_ORDER_STATUSES = ['CREATED', 'CONFIRMED', 'PARTIALLY_PAID', 'PAID', 'DISPATCHED'];

// /inventory/stocks returns InventoryStock entities with nested product/location
// objects; normalize to flat ids so all consumers can use s.productId / s.locationId.
const normalizeStock = (rows) =>
  (rows || []).map((s) => ({
    ...s,
    productId: s.productId ?? s.product?.id,
    locationId: s.locationId ?? s.location?.id,
  }));

export const DispatchPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [dispatches, setDispatches] = useState([]);
  const [orders, setOrders] = useState([]);
  const [locations, setLocations] = useState([]);
  const [products, setProducts] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(false);
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
  const [totalRows, setTotalRows] = useState(0);

  const [openCreate, setOpenCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [viewDispatch, setViewDispatch] = useState(null);

  const [deleteId, setDeleteId] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusVehicleId, setStatusVehicleId] = useState(null);
  const [refreshingStock, setRefreshingStock] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);

  // Load dropdown data (customers, orders, locations, products, stock) - runs once on mount
  const loadDropdowns = useCallback(async () => {
    try {
      const [ordRes, locRes, prodRes, stockRes, vehRes, drvRes] = await Promise.all([
        orderApi.getAll(0, 200),
        inventoryApi.getLocations(),
        productApi.getAll({ activeOnly: true }),
        inventoryApi.getStock(),
        vehicleApi.getAll(0, 200),
        driverApi.getAllActive(),
      ]);
      setLocations(locRes.data?.data?.content || []);
      setProducts(Array.isArray(prodRes.data?.data) ? prodRes.data.data : []);
      setVehicles(vehRes.data?.data?.content || []);
      setDrivers(Array.isArray(drvRes.data?.data) ? drvRes.data.data : []);
      setStock(normalizeStock(stockRes.data?.data?.content || []));
      const oContent = ordRes.data?.data?.content || [];
      setOrders(oContent.filter((o) => DISPATCHABLE_ORDER_STATUSES.includes(o.status)));
    } catch (error) {
      enqueueSnackbar('Failed to load dropdown data', { variant: 'error' });
    }
  }, [enqueueSnackbar]);

  useEffect(() => { loadDropdowns(); }, [loadDropdowns]);

  // Manual stock refresh so availability is never stale after other users dispatch
  const refreshStock = useCallback(async (silent = false) => {
    setRefreshingStock(true);
    try {
      const stockRes = await inventoryApi.getStock();
      setStock(normalizeStock(stockRes.data?.data?.content || []));
      if (!silent) enqueueSnackbar('Stock refreshed', { variant: 'success' });
    } catch (error) {
      if (!silent) enqueueSnackbar('Failed to refresh stock', { variant: 'error' });
    } finally {
      setRefreshingStock(false);
    }
  }, [enqueueSnackbar]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const dRes = await dispatchApi.getAll(paginationModel.page, paginationModel.pageSize);
      setDispatches(dRes.data?.data?.content || []);
      setTotalRows(dRes.data?.data?.totalElements || 0);
    } catch (error) {
      enqueueSnackbar('Failed to load dispatch data', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, enqueueSnackbar]);

  useEffect(() => { load(); }, [load]);

  const formSchema = yup.object({
    orderId: yup.string().required('Order is required'),
    dispatchDate: yup.string().required('Dispatch date is required'),
    vehicleId: yup.string(),
    driverId: yup.string().max(50),
    loadingLocation: yup.string().max(100),
    destination: yup.string().max(150),
    remarks: yup.string().max(500),
  });

  const { control, handleSubmit, reset, watch } = useForm({
    resolver: yupResolver(formSchema),
    defaultValues: {
      orderId: '',
      dispatchDate: new Date().toISOString().split('T')[0],
      vehicleId: '',
      driverId: '',
      loadingLocation: '',
      destination: '',
      remarks: '',
    },
  });

  // Items are managed in local state (not part of yup schema). Prefilled when order changes.
  const [items, setItems] = useState([]);

  // Map productId -> first stock location id (used to prefill items), derived from live stock.
  const stockLocationByProduct = useMemo(() => {
    const map = {};
    stock.forEach((s) => {
      if (s.productId && s.locationId && map[s.productId] === undefined) {
        map[s.productId] = s.locationId;
      }
    });
    return map;
  }, [stock]);

  // Watch orderId to auto-fill items when order changes
  const watchedOrderId = watch('orderId');
  const selectedOrder = watchedOrderId
    ? orders.find((o) => String(o.id) === String(watchedOrderId))
    : undefined;

  useEffect(() => {
    if (watchedOrderId) {
      const ord = orders.find((o) => String(o.id) === String(watchedOrderId));
      if (ord?.items?.length) {
        setItems(
          ord.items.map((it) => ({
            productId: it.product?.id,
            quantityBricks: it.quantityBricks,
            quantityTrolleys: it.quantityTrolleys ?? '',
            locationId: stockLocationByProduct[it.product?.id] || locations[0]?.id || '',
          }))
        );
      } else {
        setItems([]);
      }
    } else {
      setItems([]);
    }
  }, [watchedOrderId, orders, stockLocationByProduct, locations]);

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        productId: products[0]?.id || '',
        quantityBricks: '',
        quantityTrolleys: '',
        locationId: locations[0]?.id || '',
      },
    ]);
  };

  const removeItemRow = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const updateItemRow = (idx, field, value) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));

  const onSubmit = async (data) => {
    if (!items.length) {
      enqueueSnackbar('Add at least one dispatch item', { variant: 'error' });
      return;
    }
    // Stock availability guard (soft block — backend also enforces atomically)
    for (const it of items) {
      const available = availableStock(it.productId, it.locationId);
      if (Number(it.quantityBricks) > available) {
        enqueueSnackbar(
          `Insufficient stock: ${productName(it.productId)} has ${available} available at ${locationName(it.locationId)}, but ${Number(it.quantityBricks)} requested`,
          { variant: 'error', autoHide: 8000 }
        );
        return;
      }
    }
    const payload = {
      orderId: Number(data.orderId),
      dispatchDate: data.dispatchDate,
      vehicleId: data.vehicleId ? Number(data.vehicleId) : undefined,
      driverId: data.driverId ? Number(data.driverId) : undefined,
      loadingLocation: data.loadingLocation || undefined,
      destination: data.destination || undefined,
      remarks: data.remarks || undefined,
      items: items.map((it) => ({
        productId: Number(it.productId),
        quantityBricks: Number(it.quantityBricks),
        quantityTrolleys: it.quantityTrolleys ? Number(it.quantityTrolleys) : undefined,
        locationId: Number(it.locationId),
      })),
    };
    setCreating(true);
    try {
      await dispatchApi.create(payload);
      enqueueSnackbar('Dispatch created successfully', { variant: 'success' });
      setOpenCreate(false);
      reset();
      setItems([]);
      load();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to create dispatch', { variant: 'error' });
    } finally {
      setCreating(false);
    }
  };

  // Update status via dropdown (optionally assign a vehicle)
  const handleUpdateStatus = async (dispatch, newStatus, vehicleId) => {
    try {
      await dispatchApi.updateStatus(dispatch.id, newStatus, vehicleId);
      enqueueSnackbar(`Status updated to ${getStatusLabel(newStatus)}`, { variant: 'success' });
      setStatusTarget(null);
      setStatusVehicleId(null);
      load();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to update status', { variant: 'error' });
    }
  };

  const handleDelete = async () => {
    try {
      await dispatchApi.delete(deleteId);
      enqueueSnackbar('Dispatch deleted', { variant: 'success' });
      setDeleteId(null);
      load();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete dispatch', { variant: 'error' });
      setDeleteId(null);
    }
  };

  const canCreate = hasEntitlement('DISPATCH_CREATE');
  const canUpdate = hasEntitlement('DISPATCH_UPDATE');
  const canDelete = hasEntitlement('DISPATCH_DELETE');

  const deliveredCount = dispatches.filter((d) => d.status === 'DELIVERED').length;
  const inTransitCount = dispatches.filter((d) => d.status === 'DISPATCHED').length;
  const pendingCount = dispatches.filter((d) => d.status === 'PLANNED' || d.status === 'LOADING').length;
  const totalBricksDelivered = dispatches
    .filter((d) => d.status === 'DELIVERED')
    .reduce((sum, d) => sum + Number(d.totalBricks || 0), 0);
  // Reserved = bricks locked in PLANNED + LOADING dispatches (soft-reserved, not yet deducted)
  const totalBricksReserved = dispatches
    .filter((d) => d.status === 'PLANNED' || d.status === 'LOADING')
    .reduce((sum, d) => sum + Number(d.totalBricks || 0), 0);

  const columns = [
    { field: 'dispatchNumber', headerName: 'Dispatch #', width: 150 },
    { field: 'orderNumber', headerName: 'Order #', width: 150 },
    { field: 'customerCode', headerName: 'Customer #', width: 130 },
    { field: 'customerName', headerName: 'Customer', width: 180 },
    {
      field: 'dispatchDate',
      headerName: 'Date',
      width: 110,
      valueGetter: (p) => (p.row.dispatchDate ? new Date(p.row.dispatchDate).toLocaleDateString('en-IN') : ''),
    },
    { field: 'driverName', headerName: 'Driver', width: 140, valueGetter: (p) => p.row.driverName || '' },
    {
      field: 'status',
      headerName: 'Status',
      width: 140,
      renderCell: (p) => (
        <Chip label={getStatusLabel(p.row.status)} color={getStatusColor(p.row.status)} size="small" variant="outlined" />
      ),
    },
    {
      field: 'totalBricks',
      headerName: 'Bricks',
      width: 120,
      valueGetter: (p) => (p.row.totalBricks != null ? Number(p.row.totalBricks).toLocaleString('en-IN') : '0'),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 150,
      sortable: false,
      renderCell: (p) => {
        const row = p.row;
        return (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Tooltip title="View">
              <IconButton size="small" onClick={() => setViewDispatch(row)}>
                <ViewIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {canUpdate && (
              <Tooltip title="Update status">
                <IconButton size="small" onClick={() => setStatusTarget(row)}>
                  <ShippingIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {canDelete && row.status === 'PLANNED' && (
              <Tooltip title="Delete (PLANNED only)">
                <IconButton size="small" color="error" onClick={() => setDeleteId(row.id)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        );
      },
    },
  ];

  const productName = (id) => products.find((pr) => pr.id === id)?.name || `#${id}`;
  const locationName = (id) => locations.find((l) => l.id === id)?.name || `#${id}`;

  // Stock availability helpers (guard against dispatching more than on hand)
  const availableStock = (productId, locationId) =>
    stock.filter((s) => s.productId === Number(productId) && s.locationId === Number(locationId))
      .reduce((sum, s) => sum + Number(s.quantityBricks || 0), 0);

  const locationsWithStock = (productId) =>
    productId ? locations.filter((l) => stock.some((s) => s.productId === Number(productId) && s.locationId === l.id)) : locations;

  // If the chosen location has no stock for the product but another location does, suggest it
  const suggestLocation = (productId, currentLocationId) => {
    if (!productId) return currentLocationId;
    if (availableStock(productId, currentLocationId) > 0) return currentLocationId;
    const withStock = locations.find((l) => availableStock(productId, l.id) > 0);
    return withStock ? withStock.id : currentLocationId;
  };

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>Dispatch</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>Create and track brick dispatches against orders</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenCreate(true)} disabled={!canCreate} sx={{ whiteSpace: 'nowrap' }}>
          New Dispatch
        </Button>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={4}>
          <Card sx={{ border: `2px solid ${theme.palette.success.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Delivered</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.success.main }}>{deliveredCount}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={4}>
          <Card sx={{ border: `2px solid ${theme.palette.info.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Dispatched</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.info.main }}>{inTransitCount}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={4}>
          <Card sx={{ border: `2px solid ${theme.palette.warning.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Planned / Loading</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{pendingCount}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={4}>
          <Card sx={{ border: `2px solid ${theme.palette.secondary.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Bricks Reserved</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.secondary.main }}>
                {totalBricksReserved.toLocaleString('en-IN')}
              </Typography>
              <Typography variant="caption" color="text.secondary">Locked in PLANNED + LOADING dispatches</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Total Bricks Delivered</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{totalBricksDelivered.toLocaleString('en-IN')}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Data Grid */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Box sx={{ height: isMobile ? 400 : 600, px: 2, pb: 2, pt: 2 }}>
          <DataGrid
            rows={dispatches}
            columns={columns}
            paginationMode="server"
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            rowCount={totalRows}
            pageSizeOptions={[5, 10, 25]}
            loading={loading}
            disableColumnMenu
            density={isMobile ? 'compact' : 'standard'}
            getRowId={(row) => String(row.id)}
            sx={{
              border: 'none',
              '& .MuiDataGrid-columnHeaders': { fontWeight: 600, bgcolor: 'grey.50' },
              '& .MuiDataGrid-cell': { borderBottom: '1px solid', borderColor: 'divider' },
            }}
            slots={{
              noRowsOverlay: () => (
                <Box sx={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}>
                  No dispatches yet
                </Box>
              ),
            }}
          />
        </Box>
      </Paper>

      {/* Create Dialog */}
      <Dialog open={openCreate} onClose={() => setOpenCreate(false)} maxWidth="md" fullWidth fullScreen={isMobile}>
        <DialogTitle>New Dispatch</DialogTitle>
        <DialogContent sx={{ pt: 2, overflowY: 'auto', maxHeight: '70vh' }}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="orderId"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Order *"
                      select
                      fullWidth
                      error={!!field.error}
                      helperText={field.error?.message}
                    >
                      {orders.map((o) => (
                        <MenuItem key={o.id} value={String(o.id)}>
                          {o.orderNumber} — {o.customer?.name} ({o.status})
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="dispatchDate"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Dispatch Date *"
                      type="date"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      error={!!field.error}
                      helperText={field.error?.message}
                    />
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="vehicleId"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      label="Vehicle (optional)"
                      fullWidth
                      value={field.value ?? ''}
                    >
                      <MenuItem value="">None</MenuItem>
                      {vehicles.map((v) => (
                        <MenuItem key={v.id} value={String(v.id)}>
                          {v.vehicleNumber} — {v.vehicleType}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="driverId"
                  control={control}
                  render={({ field }) => (
                    <Select
                      {...field}
                      label="Driver *"
                      fullWidth
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(e.target.value)}
                    >
                      <MenuItem value="">Select driver</MenuItem>
                      {drivers.map((d) => (
                        <MenuItem key={d.id} value={String(d.id)}>
                          {d.name} — {d.driverCode} ({d.vehicleSpecialization})
                        </MenuItem>
                      ))}
                    </Select>
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="loadingLocation"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Loading Location"
                      fullWidth
                    />
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="destination"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Destination"
                      fullWidth
                    />
                  )}
                />
              </Grid>
              <Grid item xs={12}>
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
              </Grid>
            </Grid>

            {/* Items editor */}
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 3, mb: 1 }}>
              Dispatch Items ({items.length})
            </Typography>
            {items.length === 0 ? (
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
                {selectedOrder ? 'This order has no line items. Add items to dispatch manually.' : 'Select an order to auto-fill its items, or add manually.'}
              </Typography>
            ) : (
              <Box sx={{ mb: 2 }}>
                {items.map((it, idx) => (
                  <Grid key={idx} container spacing={1} sx={{ mb: 1, alignItems: 'center' }}>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        select
                        size="small"
                        label="Product"
                        fullWidth
                        value={it.productId || ''}
                        onChange={(e) => updateItemRow(idx, 'productId', Number(e.target.value))}
                      >
                        {products.map((pr) => (
                          <MenuItem key={pr.id} value={pr.id}>{pr.name}</MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={4} sm={2}>
                      <TextField
                        size="small"
                        label="Bricks"
                        type="number"
                        fullWidth
                        value={it.quantityBricks ?? ''}
                        onChange={(e) => updateItemRow(idx, 'quantityBricks', e.target.value)}
                        error={Number(it.quantityBricks) > availableStock(it.productId, it.locationId)}
                        helperText={`${availableStock(it.productId, it.locationId)} available`}
                      />
                    </Grid>
                    <Grid item xs={4} sm={3}>
                      <TextField
                        select
                        size="small"
                        label="Location"
                        fullWidth
                        value={it.locationId || ''}
                        onChange={(e) => updateItemRow(idx, 'locationId', Number(e.target.value))}
                      >
                        {(locationsWithStock(it.productId).length ? locationsWithStock(it.productId) : locations).map((l) => (
                          <MenuItem key={l.id} value={l.id}>
                            {l.name} ({availableStock(it.productId, l.id)})
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={4} sm={2}>
                      <TextField
                        size="small"
                        label="Trolleys (opt)"
                        type="number"
                        fullWidth
                        value={it.quantityTrolleys ?? ''}
                        onChange={(e) => updateItemRow(idx, 'quantityTrolleys', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={1} sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <IconButton size="small" color="error" onClick={() => removeItemRow(idx)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Grid>
                  </Grid>
                ))}
              </Box>
            )}
            <Button startIcon={<AddIcon />} onClick={addItemRow} disabled={!products.length} size="small" sx={{ mb: 2 }}>
              Add Item
            </Button>

            <DialogActions>
              <Button onClick={() => setOpenCreate(false)}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={creating || !items.length}>
                {creating ? <CircularProgress size={20} /> : 'Create Dispatch'}
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>

      {/* Status Update Dialog */}
      <Dialog open={!!statusTarget} onClose={() => { setStatusTarget(null); setStatusVehicleId(null); }} maxWidth="xs">
        <DialogTitle>Update Status</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Move dispatch {statusTarget?.dispatchNumber} to a new status:
          </Typography>
          {statusTarget && DISPATCH_STATUSES.filter((s) => s !== statusTarget.status && canTransition(statusTarget.status, s)).map((s) => {
            const showVehicle = s === 'LOADING';
            return (
              <Box key={s} sx={{ mb: 1 }}>
                {showVehicle && (
                  <TextField
                    select
                    label="Assign Vehicle"
                    fullWidth
                    value={statusVehicleId ?? ''}
                    onChange={(e) => setStatusVehicleId(e.target.value)}
                    sx={{ mb: 1 }}
                  >
                    <MenuItem value="">Select vehicle</MenuItem>
                    {vehicles.map((v) => (
                      <MenuItem key={v.id} value={v.id}>
                        {v.vehicleNumber} — {v.vehicleType}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                <Button
                  fullWidth
                  variant="outlined"
                  onClick={() => handleUpdateStatus(statusTarget, s, statusVehicleId || undefined)}
                >
                  {getStatusLabel(s)}
                </Button>
              </Box>
            );
          })}
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={deleteId !== null} onClose={() => setDeleteId(null)} maxWidth="xs">
        <DialogTitle>Delete Dispatch</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This dispatch will be permanently removed. Inventory will be restored. Only <strong>PLANNED</strong> dispatches can be deleted.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDelete}>Delete</Button>
        </DialogActions>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={!!viewDispatch} onClose={() => setViewDispatch(null)} maxWidth="md" fullWidth>
        <DialogTitle>Dispatch {viewDispatch?.dispatchNumber}</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {viewDispatch && (
            <Grid container spacing={2}>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Order</Typography><Typography>{viewDispatch.orderNumber}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Customer #</Typography><Typography>{viewDispatch.customerCode || '—'}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Customer</Typography><Typography>{viewDispatch.customerName || '—'}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Date</Typography><Typography>{viewDispatch.dispatchDate ? new Date(viewDispatch.dispatchDate).toLocaleDateString('en-IN') : '—'}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Status</Typography><Chip label={getStatusLabel(viewDispatch.status)} color={getStatusColor(viewDispatch.status)} size="small" /></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Driver</Typography><Typography>{viewDispatch.driverName || '—'}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Vehicle</Typography><Typography>{viewDispatch.vehicleNumber || '—'}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Loading Location</Typography><Typography>{viewDispatch.loadingLocation || '—'}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Destination</Typography><Typography>{viewDispatch.destination || '—'}</Typography></Grid>
              {viewDispatch.remarks && <Grid item xs={12}><Typography variant="body2" color="text.secondary">Remarks</Typography><Typography>{viewDispatch.remarks}</Typography></Grid>}
              {viewDispatch.items?.length > 0 && (
                <Grid item xs={12}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>Items</Typography>
                  {viewDispatch.items.map((it, i) => (
                    <Typography key={i} variant="body2" color="text.secondary">
                      • {productName(it.productId)} — {Number(it.quantityBricks).toLocaleString('en-IN')} bricks @ {locationName(it.locationId)}
                    </Typography>
                  ))}
                </Grid>
              )}
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDispatch(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default DispatchPage;
