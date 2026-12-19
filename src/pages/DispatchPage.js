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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  LocalShipping as DispatchIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { dispatchApi, orderApi, vehicleApi, driverApi, inventoryApi } from '../services/api';

const dispatchSchema = yup.object({
  orderId: yup.number().required('Order is required'),
  dispatchDate: yup.string().required('Dispatch date is required'),
  vehicleId: yup.string().notRequired(),
  driverId: yup.string().notRequired(),
  loadingLocation: yup.string().max(200).notRequired(),
  destination: yup.string().max(200).notRequired(),
  remarks: yup.string().max(500).notRequired(),
});

// Order states that still accept a new dispatch (mirrors DispatchService.create rules)
const DISPATCHABLE_ORDER_STATUSES = ['CREATED', 'CONFIRMED', 'PARTIALLY_PAID', 'PAID', 'DISPATCHED'];

const STATUS_COLORS = {
  PLANNED: 'default',
  LOADING: 'warning',
  DISPATCHED: 'info',
  DELIVERED: 'success',
  CANCELLED: 'error',
};

const today = () => new Date().toISOString().slice(0, 10);

export const DispatchPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [dispatches, setDispatches] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(false);
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
  const [searchText, setSearchText] = useState('');

  // Reference data for dropdowns (loaded once; failures degrade gracefully)
  const [orders, setOrders] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [stockRows, setStockRows] = useState([]);
  const [referenceError, setReferenceError] = useState('');

  const [kpis, setKpis] = useState({ planned: 0, loading: 0, dispatched: 0, delivered: 0, bricks: 0 });

  // Create dialog
  const [openDialog, setOpenDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [itemRows, setItemRows] = useState([]);
  const [itemError, setItemError] = useState('');

  // View / advance / delete dialogs
  const [viewDispatch, setViewDispatch] = useState(null);
  const [advance, setAdvance] = useState(null); // { dispatch, status, vehicleId }
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingDispatch, setDeletingDispatch] = useState(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm({
    resolver: yupResolver(dispatchSchema),
    defaultValues: {
      orderId: '',
      dispatchDate: today(),
      vehicleId: '',
      driverId: '',
      loadingLocation: '',
      destination: '',
      remarks: '',
    },
  });

  const loadDispatches = useCallback(async () => {
    try {
      setLoading(true);
      const res = await dispatchApi.getAll(paginationModel.page, paginationModel.pageSize);
      setDispatches(res.data?.data?.content || []);
      setTotalRows(res.data?.data?.totalElements || 0);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load dispatches', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel, enqueueSnackbar]);

  const loadKpis = useCallback(async () => {
    try {
      const yearStart = `${new Date().getFullYear()}-01-01`;
      const [planned, loading, dispatched, delivered, bricks] = await Promise.all([
        dispatchApi.countByStatus('PLANNED'),
        dispatchApi.countByStatus('LOADING'),
        dispatchApi.countByStatus('DISPATCHED'),
        dispatchApi.countByStatus('DELIVERED'),
        dispatchApi.totalDeliveredBricksSince(yearStart),
      ]);
      setKpis({
        planned: planned.data?.data ?? 0,
        loading: loading.data?.data ?? 0,
        dispatched: dispatched.data?.data ?? 0,
        delivered: delivered.data?.data ?? 0,
        bricks: bricks.data?.data ?? 0,
      });
    } catch (error) {
      // KPIs are non-critical; ignore
    }
  }, []);

  const loadReferences = useCallback(async () => {
    const failures = [];
    try {
      const res = await orderApi.getAll(0, 100);
      setOrders(res.data?.data?.content || []);
    } catch (e) {
      failures.push('orders');
    }
    try {
      const res = await vehicleApi.getAll(0, 100);
      setVehicles((res.data?.data?.content || []).filter((v) => v.active));
    } catch (e) {
      failures.push('vehicles');
    }
    try {
      const res = await driverApi.getActive();
      setDrivers(res.data?.data || []);
    } catch (e) {
      failures.push('drivers');
    }
    try {
      const res = await inventoryApi.getStocks(0, 100);
      setStockRows(res.data?.data?.content || []);
    } catch (e) {
      failures.push('inventory');
    }
    if (failures.length) {
      setReferenceError(`Could not load ${failures.join(', ')} for the dispatch form — check your permissions`);
    }
  }, []);

  useEffect(() => {
    loadDispatches();
  }, [loadDispatches]);

  useEffect(() => {
    loadKpis();
    loadReferences();
  }, [loadKpis, loadReferences]);

  // ---- Dropdown option builders ----

  const dispatchableOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (!DISPATCHABLE_ORDER_STATUSES.includes(o.status)) return false;
        // Remaining room = ordered - delivered - in-flight; an order with no room
        // (nothing left to plan) is excluded.
        const ordered = Number(o.orderedBricks ?? 0);
        if (ordered <= 0) return true; // no quantity data (legacy/zero-item) — let the user decide
        const delivered = Number(o.deliveredBricks ?? 0);
        const inFlight = Number(o.inFlightBricks ?? 0);
        return ordered - delivered - inFlight > 0;
      }),
    [orders]
  );

  const productOptions = useMemo(() => {
    const map = new Map();
    stockRows.forEach((s) => {
      const pid = s.productId ?? s.product?.id;
      if (pid == null) return;
      const entry = map.get(pid) || { value: pid, label: s.product?.name || s.productName || `Product #${pid}`, available: 0 };
      entry.available += Number(s.quantityBricks ?? 0);
      map.set(pid, entry);
    });
    return Array.from(map.values()).filter((p) => p.available > 0);
  }, [stockRows]);

  const locationOptionsFor = useCallback(
    (productId) => {
      if (!productId) return [];
      const pid = Number(productId);
      return stockRows
        .filter((s) => (s.productId ?? s.product?.id) === pid && Number(s.quantityBricks ?? 0) > 0)
        .map((s) => ({
          value: s.location?.id ?? '',
          label: `${s.location?.locationCode ? s.location.locationCode + ' · ' : ''}${
            s.location?.name || 'Unknown location'
          } (${s.quantityBricks} available)`,
        }));
    },
    [stockRows]
  );

  const prefillItemsFromOrder = useCallback(
    (order) => {
      const orderItems = order?.items || [];
      // Multi-trip orders: prefill only what is left to deliver, split proportionally
      // across the order's items (delivered + in-flight bricks are already on the road/in hands).
      const ordered = Number(order?.orderedBricks ?? 0);
      const delivered = Number(order?.deliveredBricks ?? 0);
      const inFlight = Number(order?.inFlightBricks ?? 0); // authoritative from backend
      const remaining = ordered > 0 ? Math.max(0, ordered - delivered - inFlight) : 0;
      const hasRemaining = order?.status === 'DISPATCHED' && remaining > 0;
      const orderTotal = orderItems.reduce((sum, oi) => sum + Number(oi.quantityBricks ?? 0), 0);
      return orderItems.map((oi, idx) => {
        const pid = oi.product?.id;
        const stockForProduct = stockRows.filter(
          (s) => (s.productId ?? s.product?.id) === pid && Number(s.quantityBricks ?? 0) > 0
        );
        const baseQty = Number(oi.quantityBricks ?? 0);
        let qty = baseQty;
        if (hasRemaining) {
          // Proportional share of what's left; last item absorbs the rounding remainder
          if (idx === orderItems.length - 1) {
            const allocatedSoFar = orderItems.slice(0, -1).reduce((sum, o) => {
              const share = orderTotal > 0 ? Math.floor((Number(o.quantityBricks ?? 0) * remaining) / orderTotal) : 0;
              return sum + share;
            }, 0);
            qty = Math.max(0, remaining - allocatedSoFar);
          } else {
            qty = orderTotal > 0 ? Math.floor((baseQty * remaining) / orderTotal) : 0;
          }
        }
        return {
          key: idx,
          productId: pid ?? '',
          quantityBricks: qty,
          quantityTrolleys: oi.quantityTrolleys ?? '',
          locationId: stockForProduct.length ? stockForProduct[0].location?.id ?? '' : '',
        };
      });
    },
    [stockRows]
  );

  // ---- Create dialog ----

  const handleOpenCreate = () => {
    reset({
      orderId: '',
      dispatchDate: today(),
      vehicleId: '',
      driverId: '',
      loadingLocation: '',
      destination: '',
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

  const handleOrderSelect = (orderId) => {
    const order = orders.find((o) => String(o.id) === String(orderId));
    setItemRows(prefillItemsFromOrder(order));
    if (order?.customer?.name) {
      setValue('destination', order.customer.name, { shouldValidate: false });
    }
  };

  const updateItemRow = (index, patch) => {
    setItemRows((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    setItemError('');
  };

  const addItemRow = () => {
    setItemRows((rows) => [
      ...rows,
      { key: Date.now(), productId: '', quantityBricks: '', quantityTrolleys: '', locationId: '' },
    ]);
  };

  const removeItemRow = (index) => {
    setItemRows((rows) => rows.filter((_, i) => i !== index));
    setItemError('');
  };

  const validateItems = () => {
    if (itemRows.length === 0) return 'Add at least one dispatch item';
    for (const row of itemRows) {
      if (!row.productId) return 'Every item needs a product';
      if (row.quantityBricks === '' || Number(row.quantityBricks) <= 0) return 'Quantity in bricks must be a positive number';
      if (row.locationId === '' || row.locationId == null) return 'Every item needs a stock location';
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
      await dispatchApi.create({
        orderId: Number(data.orderId),
        dispatchDate: data.dispatchDate,
        vehicleId: data.vehicleId ? Number(data.vehicleId) : null,
        driverId: data.driverId ? Number(data.driverId) : null,
        loadingLocation: data.loadingLocation || null,
        destination: data.destination || null,
        remarks: data.remarks || null,
        items: itemRows.map((r) => ({
          productId: Number(r.productId),
          quantityBricks: Number(r.quantityBricks),
          quantityTrolleys: r.quantityTrolleys !== '' ? Number(r.quantityTrolleys) : null,
          locationId: Number(r.locationId),
        })),
      });
      enqueueSnackbar('Dispatch created successfully', { variant: 'success' });
      handleCloseDialog();
      loadDispatches();
      loadKpis();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to create dispatch', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // ---- Status advance ----

  const openAdvance = (dispatch, status) => {
    setAdvance({ dispatch, status, vehicleId: dispatch.vehicleId ? String(dispatch.vehicleId) : '' });
  };

  const confirmAdvance = async () => {
    try {
      setSaving(true);
      const vehicleId = advance.status === 'LOADING' && advance.vehicleId ? Number(advance.vehicleId) : null;
      await dispatchApi.updateStatus(advance.dispatch.id, advance.status, vehicleId);
      enqueueSnackbar(`Dispatch ${advance.dispatch.dispatchNumber} moved to ${advance.status}`, { variant: 'success' });
      setAdvance(null);
      loadDispatches();
      loadKpis();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to update dispatch status', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // ---- Delete ----

  const confirmDelete = async () => {
    try {
      setSaving(true);
      await dispatchApi.delete(deletingDispatch.id);
      enqueueSnackbar('Dispatch deleted successfully', { variant: 'success' });
      setDeleteDialogOpen(false);
      setDeletingDispatch(null);
      loadDispatches();
      loadKpis();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete dispatch', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // ---- Filtering ----

  const filteredDispatches = useMemo(() => {
    if (!searchText.trim()) return dispatches;
    const q = searchText.trim().toLowerCase();
    return dispatches.filter((d) =>
      [d.dispatchNumber, d.orderNumber, d.customerName, d.vehicleNumber, d.driverName, d.status]
        .some((v) => (v || '').toString().toLowerCase().includes(q))
    );
  }, [dispatches, searchText]);

  const columns = [
    { field: 'dispatchNumber', headerName: 'Dispatch #', width: 140 },
    { field: 'orderNumber', headerName: 'Order #', width: 120, renderCell: (params) => params.row.orderNumber || '-' },
    {
      field: 'customerName',
      headerName: 'Customer',
      width: 160,
      renderCell: (params) => params.row.customerName || '-',
    },
    { field: 'dispatchDate', headerName: 'Dispatch Date', width: 120 },
    {
      field: 'vehicleNumber',
      headerName: 'Vehicle',
      width: 140,
      renderCell: (params) => params.row.vehicleNumber || '-',
    },
    {
      field: 'driverName',
      headerName: 'Driver',
      width: 130,
      renderCell: (params) => params.row.driverName || '-',
    },
    {
      field: 'totalBricks',
      headerName: 'Bricks',
      width: 100,
      renderCell: (params) => (params.row.totalBricks ?? 0).toLocaleString(),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => (
        <Chip
          label={params.row.status}
          color={STATUS_COLORS[params.row.status] || 'default'}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 300,
      sortable: false,
      renderCell: (params) => {
        const d = params.row;
        const allowed = d.allowedStatuses || [];
        return (
          <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
            <Tooltip title="View details">
              <IconButton
                size="small"
                color="primary"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewDispatch(d);
                }}
              >
                <ViewIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {allowed.length > 0 &&
              hasEntitlement('DISPATCH_UPDATE') &&
              allowed.map((s) => (
                <Button
                  key={s}
                  size="small"
                  variant="outlined"
                  color={s === 'CANCELLED' ? 'error' : 'primary'}
                  onClick={(e) => {
                    e.stopPropagation();
                    openAdvance(d, s);
                  }}
                  sx={{ fontSize: '0.7rem', textTransform: 'uppercase', px: 1, minWidth: 'auto', py: 0.25 }}
                >
                  {s === 'CANCELLED' ? 'Cancel' : s.charAt(0) + s.slice(1).toLowerCase()}
                </Button>
              ))}
            {d.status === 'PLANNED' && hasEntitlement('DISPATCH_DELETE') && (
              <Tooltip title="Delete">
                <IconButton
                  size="small"
                  color="error"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeletingDispatch(d);
                    setDeleteDialogOpen(true);
                  }}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        );
      },
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Page Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DispatchIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
              Dispatch
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Plan dispatches against orders — vehicle and driver are picked from registered records
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleOpenCreate}
          disabled={!hasEntitlement('DISPATCH_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          New Dispatch
        </Button>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Planned
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {kpis.planned}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.warning.main}` }}>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Loading
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.warning.main }}>
                {kpis.loading}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.info.main}` }}>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                In Transit
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.info.main }}>
                {kpis.dispatched}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.success.main}` }}>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Bricks Delivered (YTD)
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.success.main }}>
                {kpis.bricks.toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          placeholder="Search by dispatch #, order #, customer, vehicle, driver…"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          size="small"
        />
      </Paper>

      {/* Data Grid */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Box sx={{ height: isMobile ? 400 : 560, px: 2, pb: 2, pt: 2 }}>
          <DataGrid
            rows={filteredDispatches}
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
          {!loading && dispatches.length === 0 && (
            <Box sx={{ p: 2, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No dispatches yet. Create one against an order to get started.
              </Typography>
            </Box>
          )}
        </Box>
      </Paper>

      {/* Create Dispatch Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth fullScreen={isMobile}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogTitle>Create New Dispatch</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            {referenceError && (
              <Typography variant="caption" color="warning.dark" sx={{ px: 1 }}>
                {referenceError}
              </Typography>
            )}

            <Controller
              name="orderId"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Sales Order"
                  select
                  required
                  error={!!errors.orderId}
                  helperText={errors.orderId?.message || 'Includes open orders and in-progress deliveries (multi-trip)'}
                  onChange={(e) => {
                    field.onChange(e);
                    handleOrderSelect(e.target.value);
                  }}
                >
                  {dispatchableOrders.map((o) => {
                    const ordered = Number(o.orderedBricks ?? 0);
                    const delivered = Number(o.deliveredBricks ?? 0);
                    const inFlight = Number(o.inFlightBricks ?? 0); // authoritative from backend
                    const remaining = ordered > 0 ? Math.max(0, ordered - delivered - inFlight) : null;
                    const remainingNote =
                      o.status === 'DISPATCHED' && remaining != null
                        ? remaining > 0
                          ? ` · ${remaining.toLocaleString()} bricks left`
                          : ' · fully delivered'
                        : '';
                    return (
                      <MenuItem key={o.id} value={String(o.id)}>
                        {o.orderNumber} — {o.customer?.name || 'Unknown customer'} ({o.status})
                        {remainingNote}
                      </MenuItem>
                    );
                  })}
                </TextField>
              )}
            />

            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}>
                <Controller
                  name="dispatchDate"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Dispatch Date"
                      type="date"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      error={!!errors.dispatchDate}
                      helperText={errors.dispatchDate?.message}
                    />
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <Controller
                  name="vehicleId"
                  control={control}
                  render={({ field }) => (
                    <TextField {...field} label="Vehicle" select helperText={vehicles.length ? 'From registered vehicles' : 'No active vehicles found'}>
                      <MenuItem value="">No vehicle yet</MenuItem>
                      {vehicles.map((v) => (
                        <MenuItem key={v.id} value={String(v.id)}>
                          {v.vehicleNumber}
                          {v.ownerName ? ` · ${v.ownerName}` : ''}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <Controller
                  name="driverId"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Driver"
                      select
                      helperText={drivers.length ? 'From registered drivers' : 'No active drivers found'}
                    >
                      <MenuItem value="">Unassigned</MenuItem>
                      {drivers.map((d) => (
                        <MenuItem key={d.id} value={String(d.id)}>
                          {d.name}
                          {d.contactNumber ? ` · ${d.contactNumber}` : ''}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="loadingLocation"
                  control={control}
                  render={({ field }) => (
                    <TextField {...field} label="Loading Location" error={!!errors.loadingLocation} helperText={errors.loadingLocation?.message} />
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="destination"
                  control={control}
                  render={({ field }) => (
                    <TextField {...field} label="Destination" error={!!errors.destination} helperText={errors.destination?.message} />
                  )}
                />
              </Grid>
            </Grid>

            {/* Dispatch items — product + stock location chosen from live inventory */}
            <Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  Dispatch Items
                </Typography>
                <Button size="small" onClick={addItemRow} disabled={productOptions.length === 0} startIcon={<AddIcon />}>
                  Add Item
                </Button>
              </Box>
              {itemRows.length === 0 && (
                <Typography variant="caption" color="text.secondary">
                  {productOptions.length === 0
                    ? 'No stock with available bricks found — items cannot be added yet'
                    : 'Select an order to prefill items, or add them manually'}
                </Typography>
              )}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {itemRows.map((row, idx) => (
                  <Grid container key={row.key} spacing={1} alignItems="center">
                    <Grid item xs={12} sm={4}>
                      <Select
                        fullWidth
                        size="small"
                        value={row.productId}
                        onChange={(e) =>
                          updateItemRow(idx, { productId: e.target.value, locationId: locationOptionsFor(e.target.value)[0]?.value ?? '' })
                        }
                      >
                        {productOptions.map((p) => (
                          <MenuItem key={p.value} value={p.value}>
                            {p.label} ({p.available.toLocaleString()} bricks available)
                          </MenuItem>
                        ))}
                      </Select>
                    </Grid>
                    <Grid item xs={4} sm={2}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        min={1}
                        value={row.quantityBricks}
                        onChange={(e) => updateItemRow(idx, { quantityBricks: e.target.value })}
                        placeholder="Qty (bricks)"
                        InputLabelProps={{ shrink: true }}
                        label="Qty (bricks)"
                        required
                      />
                    </Grid>
                    <Grid item xs={5} sm={2}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        min={0}
                        value={row.quantityTrolleys}
                        onChange={(e) => updateItemRow(idx, { quantityTrolleys: e.target.value })}
                        placeholder="Trolleys (opt.)"
                        InputLabelProps={{ shrink: true }}
                        label="Trolleys (opt.)"
                      />
                    </Grid>
                    <Grid item xs={4} sm={3}>
                      <Select
                        fullWidth
                        size="small"
                        value={row.locationId}
                        onChange={(e) => updateItemRow(idx, { locationId: e.target.value })}
                        disabled={!row.productId}
                      >
                        {locationOptionsFor(row.productId).map((loc) => (
                          <MenuItem key={loc.value} value={loc.value}>
                            {loc.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </Grid>
                    <Grid item xs={3} sm={1} sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <IconButton size="small" color="error" onClick={() => removeItemRow(idx)} aria-label="Remove item">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Grid>
                  </Grid>
                ))}
              </Box>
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
              Create Dispatch
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* View Dispatch Dialog */}
      <Dialog
        open={!!viewDispatch}
        onClose={() => setViewDispatch(null)}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle>Dispatch Details</DialogTitle>
        {viewDispatch && (
          <DialogContent sx={{ pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Dispatch Number
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewDispatch.dispatchNumber}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Order
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewDispatch.orderNumber || `#${viewDispatch.orderId}`}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Customer
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewDispatch.customerName || '-'}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Dispatch Date
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewDispatch.dispatchDate}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Vehicle
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewDispatch.vehicleNumber || 'Not assigned'}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Driver
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewDispatch.driverName || 'Unassigned'}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Loading Location
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewDispatch.loadingLocation || '-'}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Destination
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {viewDispatch.destination || '-'}
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Status
                </Typography>
                <Box sx={{ mt: 0.5 }}>
                  <Chip
                    label={viewDispatch.status}
                    color={STATUS_COLORS[viewDispatch.status] || 'default'}
                    size="small"
                    variant="outlined"
                  />
                </Box>
              </Grid>
              {viewDispatch.remarks && (
                <Grid item xs={12}>
                  <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                    Remarks
                  </Typography>
                  <Typography variant="body2">{viewDispatch.remarks}</Typography>
                </Grid>
              )}
            </Grid>

            {(viewDispatch.items?.length ?? 0) > 0 && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                  Items
                </Typography>
                {viewDispatch.items.map((item) => (
                  <Box key={item.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" sx={{ flex: 1 }}>
                      {item.productName || `Product #${item.productId}`}
                    </Typography>
                    <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
                      {item.locationName ? `${item.locationName} · ` : ''}
                      {item.quantityBricks.toLocaleString()} bricks
                    </Typography>
                  </Box>
                ))}
                <Box sx={{ mt: 1, display: 'flex', justifyContent: 'flex-end' }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Total: {(viewDispatch.totalBricks ?? 0).toLocaleString()} bricks
                  </Typography>
                </Box>
              </Box>
            )}
          </DialogContent>
        )}
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setViewDispatch(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Advance Status Dialog */}
      <Dialog open={!!advance} onClose={() => setAdvance(null)} maxWidth="xs" fullWidth>
        {advance && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>
              Move {advance.dispatch.dispatchNumber} to {advance.status}
            </DialogTitle>
            <DialogContent sx={{ pt: 2 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7, mb: 2 }}>
                {advance.status === 'LOADING' && 'Assigning a vehicle is optional; the dispatch moves to LOADING.'}
                {advance.status === 'DISPATCHED' && 'Stock will be deducted from inventory and the order marked as dispatched.'}
                {advance.status === 'DELIVERED' && 'The dispatch is marked as delivered and the order is closed out.'}
                {advance.status === 'CANCELLED' && 'Reserved stock will be released back to inventory. This can only be done while the dispatch is PLANNED or LOADING.'}
              </Typography>
              {advance.status === 'LOADING' && (
                <FormControl fullWidth>
                  <InputLabel>Vehicle (optional)</InputLabel>
                  <Select
                    value={advance.vehicleId}
                    label="Vehicle (optional)"
                    onChange={(e) => setAdvance((a) => ({ ...a, vehicleId: e.target.value }))}
                  >
                    <MenuItem value="">Keep current / no vehicle</MenuItem>
                    {vehicles.map((v) => (
                      <MenuItem key={v.id} value={String(v.id)}>
                        {v.vehicleNumber}
                        {v.ownerName ? ` · ${v.ownerName}` : ''}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setAdvance(null)} color="inherit">
                Cancel
              </Button>
              <Button variant="contained" color={advance.status === 'CANCELLED' ? 'error' : 'primary'} loading={saving} onClick={confirmAdvance}>
                Confirm
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false);
          setDeletingDispatch(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Dispatch</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Delete dispatch <strong>{deletingDispatch?.dispatchNumber}</strong>? Only planned dispatches can
            be deleted; reserved stock will be released automatically. This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => {
              setDeleteDialogOpen(false);
              setDeletingDispatch(null);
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

export default DispatchPage;
