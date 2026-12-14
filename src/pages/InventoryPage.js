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
  Card,
  CardContent,
  Chip,
  Alert,
  MenuItem,
  Select,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  WarningAmber as WarningIcon,
  LocalShipping as TransportIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { inventoryApi, productApi } from '../services/api';

const getStockStatus = (quantity, reorderLevel) => {
  if (quantity <= reorderLevel) return { label: 'Low Stock', color: 'error' };
  if (quantity <= reorderLevel * 1.5) return { label: 'Medium Stock', color: 'warning' };
  return { label: 'Good Stock', color: 'success' };
};

export const InventoryPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [inventory, setInventory] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [locations, setLocations] = useState([]);
  const [products, setProducts] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 10,
    page: 0,
  });
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(false);

  // Load products and locations for the Add Stock dialog
  const loadDependencies = useCallback(async () => {
    try {
      const [prodRes, locRes] = await Promise.all([
        productApi.getAll({ activeOnly: true }),
        inventoryApi.getLocations()
      ]);
      setProducts(prodRes.data?.data?.content || prodRes.data?.data || []);
      setLocations(locRes.data?.data?.content || locRes.data?.data || []);
    } catch (error) {
      console.error('Failed to load dependencies', error);
    }
  }, []);

  // Load inventory, transactions
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const iRes = await inventoryApi.getAll(paginationModel.page, paginationModel.pageSize, searchText);
      setInventory(iRes.data?.data?.content || []);
      setTotalRows(iRes.data?.data?.totalElements || 0);
    } catch (error) {
      enqueueSnackbar('Failed to load inventory', { variant: 'error' });
    } finally {
      setLoading(false);
    }
    try {
      const tRes = await inventoryApi.getTransactions(paginationModel.page, paginationModel.pageSize);
      setTransactions(tRes.data?.data?.content || []);
    } catch (error) {
      enqueueSnackbar('Failed to load transactions', { variant: 'error' });
    }
  }, [paginationModel.page, paginationModel.pageSize, searchText, enqueueSnackbar]);

  useEffect(() => {
    loadData();
    loadDependencies();
  }, [loadData, loadDependencies]);

  const {
    control,
    formState: { errors },
    reset,
    handleSubmit,
  } = useForm({
    resolver: yupResolver(yup.object({
      productId: yup.number().min(1, 'Product ID must be positive').required('Product is required'),
      quantity: yup.number().min(1, 'Quantity must be positive').required('Quantity is required'),
      locationId: yup.number().min(1, 'Location ID must be positive').required('Location is required'),
    })),
    defaultValues: {
      productId: null,
      quantity: 0,
      locationId: null,
    },
    mode: 'onChange',
  });

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const productId = Number(data.productId);
      const locationId = Number(data.locationId);
      const quantity = Number(data.quantity);

      if (editingId) {
        // For editing, we might want to use adjustStock or update
        // But the backend createOrUpdateStock is more suitable for "Add Stock"
        await inventoryApi.addStock(productId, locationId, quantity, 'Manual stock update');
        enqueueSnackbar('Inventory updated successfully', { variant: 'success' });
      } else {
        await inventoryApi.addStock(productId, locationId, quantity, 'Initial manual stock');
        enqueueSnackbar('Inventory record created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
      loadData();
    } catch (error) {
      enqueueSnackbar(
        error.response?.data?.message || 'Failed to save inventory',
        { variant: 'error' }
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (item = null) => {
    if (item) {
      setEditingId(item.id);
      reset({
        productId: item.productId,
        quantity: item.quantity,
        locationId: item.locationId,
      });
    } else {
      reset({
        productId: null,
        quantity: 0,
        locationId: null,
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    reset();
    setEditingId(null);
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleDelete = (id) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    try {
      await inventoryApi.delete(deletingId);
      enqueueSnackbar('Inventory record deleted successfully', { variant: 'success' });
      setInventory(inventory.filter((i) => i.id !== deletingId));
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete inventory', { variant: 'error' });
    } finally {
      setDeleteDialogOpen(false);
      setDeletingId(null);
    }
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  // Low stock items
  const lowStockItems = inventory.filter((item) => item.quantity <= item.reorderLevel);

  const columns = [
    { field: 'productId', headerName: 'Product ID', width: 120, getRowId: (row) => String(row.id) },
    { field: 'productName', headerName: 'Product Name', width: 150, getRowId: (row) => String(row.id) },
    {
      field: 'quantity',
      headerName: 'Quantity',
      width: 100,
      getRowId: (row) => String(row.id),
      renderCell: (params) => params.value?.toLocaleString(),
    },
    {
      field: 'reorderLevel',
      headerName: 'Reorder Level',
      width: 120,
      getRowId: (row) => String(row.id),
      renderCell: (params) => params.value?.toLocaleString(),
    },
    {
      field: 'status',
      headerName: 'Stock Status',
      width: 130,
      getRowId: (row) => String(row.id),
      renderCell: (params) => {
        const status = getStockStatus(params.row.quantity, params.row.reorderLevel);
        return (
          <Chip
            label={status.label}
            color={status.color}
            size="small"
            variant="outlined"
            icon={status.label === 'Low Stock' ? <WarningIcon /> : undefined}
          />
        );
      },
    },
    { field: 'warehouseLocation', headerName: 'Location', width: 120,
      valueGetter: (params) => params.row.warehouseLocationName || params.row.warehouseLocation || '-' },
    { field: 'actions', headerName: 'Actions', width: 150, sortable: false, renderCell: (params) => (
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Tooltip title="Edit">
          <IconButton
            size="small"
            onClick={() => handleOpenDialog(params.row)}
            disabled={!hasEntitlement('INVENTORY_UPDATE')}
          >
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton
            size="small"
            onClick={() => handleDelete(params.id)}
            disabled={!hasEntitlement('INVENTORY_DELETE')}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    ),
  },
  ];

  // Transaction columns
  const transactionColumns = [
    { field: 'transactionDate', headerName: 'Date', width: 120, getRowId: (row) => String(row.id) },
    { field: 'productName', headerName: 'Product', width: 150, getRowId: (row) => String(row.id) },
    { field: 'quantityDelta', headerName: 'Quantity Delta', width: 130, getRowId: (row) => String(row.id),
      renderCell: (params) => params.value >= 0 ? `+${params.value}` : String(params.value) },
    { field: 'reason', headerName: 'Reason', width: 200, getRowId: (row) => String(row.id) },
    { field: 'locationName', headerName: 'Location', width: 130, getRowId: (row) => String(row.id) },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Page Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Inventory
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Track product stock and warehouse locations
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('INVENTORY_CREATE')}
          sx={{ whiteSpace: 'nowrap', borderRadius: 2, py: 1.25, px: 2.5, fontWeight: 600 }}
        >
          Add Stock
        </Button>
      </Box>

      {/* Low Stock Alert */}
      {lowStockItems.length > 0 && (
        <Alert severity="warning" sx={{ mb: 3 }} icon={<WarningIcon />}>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
            {lowStockItems.length} product(s) have low stock levels
          </Typography>
          <Typography variant="caption">
            {lowStockItems.map((item) => item.productName).join(', ')}
          </Typography>
        </Alert>
      )}

      {/* Summary Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Items
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {inventory.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Stock Value
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                ₹{inventory.reduce((sum, item) => sum + (item.quantity * 10), 0).toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.error.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Low Stock Items
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.error.main }}>
                {lowStockItems.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.success.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Good Stock
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.success.main }}>
                {inventory.filter((item) => item.quantity > item.reorderLevel * 1.5).length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          placeholder="Search inventory by product name or code..."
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
          rows={inventory}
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

      {/* Transactions Sub-section */}
      <Grid container spacing={2} sx={{ mb: 3, mt: 3 }}>
        <Grid item xs={12}>
          <Typography variant="h6" sx={{ fontWeight: 600, color: theme.palette.text.primary, mb: 1 }}>
            Recent Transactions
          </Typography>
        </Grid>
        <Grid item xs={12}>
          {transactions.length === 0
            ? <Typography variant="body2" sx={{ color: 'text.secondary' }}>No transactions found</Typography>
            : <DataGrid
              rows={transactions}
              columns={transactionColumns}
              pageSize={10}
              disableColumnMenu
              density="standard"
              sx={{
                border: 'none',
                '& .MuiDataGrid-columnHeaders': { fontWeight: 600, bgcolor: 'grey.50' },
                '& .MuiDataGrid-cell': { borderBottom: '1px solid', borderColor: 'divider' },
              }}
            />}
        </Grid>
      </Grid>

      {/* Location Filter + Adjust Stock Section (admin only) */}
      {hasEntitlement('INVENTORY_UPDATE') && (
        <>
        <Grid container spacing={2} sx={{ mb: 3, mt: 3 }}>
          <Grid item xs={12} sm={6}>
            <Typography variant="h6" sx={{ fontWeight: 600, color: theme.palette.text.primary, mb: 1 }}>
              Adjust Stock
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
              Product: <Chip label={editingId ? 'editing' : 'select product'} color="primary" size="small" />
            </Typography>
          </Grid>
        </Grid>

        {/* Adjust Stock Form (admin) */}
        {editingId && (
          <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
            <DialogTitle sx={{ pb: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: 'warning.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TransportIcon sx={{ color: '#fff', fontSize: 18 }} />
              </Box>
              Adjust Stock for Product ID {editingId}
            </DialogTitle>
            <form onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%' }}>
              <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
                <Controller
                  name="productId"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      label="Product"
                      fullWidth
                      error={!!errors.productId}
                      helperText={errors.productId?.message}
                    >
                      {products.map((product) => (
                        <MenuItem key={product.id} value={product.id}>
                          {product.name} ({product.productCode})
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
                <Controller
                  name="quantity"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Quantity (Bricks)"
                      type="number"
                      fullWidth
                      min={0}
                      error={!!errors.quantity}
                      helperText={errors.quantity?.message}
                    />
                  )}
                />
                <Controller
                  name="locationId"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      label="Location"
                      fullWidth
                      value={field.value ?? ''}
                      error={!!errors.locationId}
                      helperText={errors.locationId?.message}
                    >
                      <MenuItem value="">Select location</MenuItem>
                      {locations.map((loc) => (
                        <MenuItem key={loc.id} value={loc.id}>
                          {loc.name || loc.locationName || `Location ${loc.id}`}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </DialogContent>
              <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
                <Button onClick={handleCloseDialog}>Cancel</Button>
                <Button variant="contained" type="submit" disabled={loading}>
                  {loading ? 'Adjusting...' : 'Adjust Stock'}
                </Button>
              </DialogActions>
            </form>
          </Dialog>
        )}

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onClose={cancelDelete} maxWidth="xs" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>Delete Inventory Record</DialogTitle>
          <DialogContent>
            <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
              Are you sure you want to delete this inventory record? This action cannot be undone.
            </Typography>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={cancelDelete} color="inherit">Cancel</Button>
            <Button onClick={confirmDelete} color="error" variant="contained">Delete</Button>
          </DialogActions>
        </Dialog>
        </>
      )}
    </Container>
  );
};

export default InventoryPage;