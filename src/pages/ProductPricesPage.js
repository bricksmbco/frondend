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
  Chip,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Grid,
  Card,
  CardContent,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  AddCircle as AddCircleIcon,
  RemoveCircle as RemoveCircleIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { productApi } from '../services/api';
import { getPriceStatus } from '../utils/priceStatus';

const productSchema = yup.object({
  productCode: yup.string().required('Product code is required').max(50),
  name: yup.string().required('Name is required').max(100),
  description: yup.string().max(500),
  bricksPerTrolley: yup.number().min(1, 'Must be at least 1').required('Bricks per trolley is required'),
});

const priceSchema = yup.object({
  pricePerTrolley: yup.number().min(0.01, 'Price must be > 0').required('Price is required'),
  effectiveFrom: yup.string().required('From date is required'),
  effectiveTo: yup.string().optional(),
});

const STATUS_COLORS = { true: 'success', false: 'default' };

export const ProductPricesPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openProductDialog, setOpenProductDialog] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [expandedProducts, setExpandedProducts] = useState({});
  const [priceHistory, setPriceHistory] = useState({});
  const [openPriceDialog, setOpenPriceDialog] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [priceEditId, setPriceEditId] = useState(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [totalRows, setTotalRows] = useState(0);

  const { control: productControl, handleSubmit: productHandleSubmit, formState: { errors: productErrors }, reset: productReset } = useForm({
    resolver: yupResolver(productSchema),
    defaultValues: { productCode: '', name: '', description: '', bricksPerTrolley: 1500 },
  });

  const { control: priceControl, handleSubmit: priceHandleSubmit, formState: { errors: priceErrors }, reset: priceReset } = useForm({
    resolver: yupResolver(priceSchema),
    defaultValues: { pricePerTrolley: '', effectiveFrom: '', effectiveTo: '' },
  });

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await productApi.getAll({ activeOnly: false });
      setProducts(res.data?.data || []);
      setTotalRows(res.data?.data?.length || 0);
    } catch {
      enqueueSnackbar('Failed to load products', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // ── Product CRUD ──
  const handleOpenProductDialog = (product = null) => {
    if (product) {
      setEditingProductId(product.id);
      productReset({ productCode: product.productCode, name: product.name, description: product.description || '', bricksPerTrolley: product.bricksPerTrolley || 1500 });
    } else {
      setEditingProductId(null);
      productReset({ productCode: '', name: '', description: '', bricksPerTrolley: 1500 });
    }
    setOpenProductDialog(true);
  };

  const handleProductSubmit = async (data) => {
    try {
      setLoading(true);
      if (editingProductId) {
        await productApi.update(editingProductId, { name: data.name, description: data.description, bricksPerTrolley: data.bricksPerTrolley });
        enqueueSnackbar('Product updated', { variant: 'success' });
      } else {
        await productApi.create({ productCode: data.productCode, name: data.name, description: data.description, bricksPerTrolley: data.bricksPerTrolley });
        enqueueSnackbar('Product created', { variant: 'success' });
      }
      setOpenProductDialog(false);
      await loadProducts();
    } catch (e) {
      enqueueSnackbar(e.response?.data?.message || 'Failed to save', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    try {
      setLoading(true);
      await productApi.delete(id);
      enqueueSnackbar('Product deactivated', { variant: 'success' });
      await loadProducts();
    } catch (e) {
      enqueueSnackbar(e.response?.data?.message || 'Failed to delete', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (product) => {
    try {
      const next = !product.active;
      await (next ? productApi.activate(product.id) : productApi.deactivate(product.id));
      enqueueSnackbar(`Product ${next ? 'activated' : 'deactivated'}`, { variant: 'success' });
      await loadProducts();
    } catch {
      enqueueSnackbar('Failed to update', { variant: 'error' });
    }
  };

  // ── Price Load ──
  const toggleExpand = async (productId) => {
    if (expandedProducts[productId]) {
      setExpandedProducts(prev => ({ ...prev, [productId]: false }));
    } else {
      setExpandedProducts(prev => ({ ...prev, [productId]: true }));
      if (!priceHistory[productId]) {
        try {
          setPriceLoading(true);
          const res = await productApi.getPriceHistory(productId);
          setPriceHistory(prev => ({ ...prev, [productId]: res.data?.data || [] }));
        } catch {
          setPriceHistory(prev => ({ ...prev, [productId]: [] }));
        } finally {
          setPriceLoading(false);
        }
      }
    }
  };

  // ── Price CRUD ──
  const handleOpenPriceDialog = (product, price = null) => {
    setSelectedProduct(product);
    if (price) {
      setPriceEditId(price.id);
      priceReset({ pricePerTrolley: price.pricePerTrolley, effectiveFrom: price.effectiveFrom, effectiveTo: price.effectiveTo || '' });
    } else {
      setPriceEditId(null);
      priceReset({ pricePerTrolley: '', effectiveFrom: '', effectiveTo: '' });
    }
    setOpenPriceDialog(true);
  };

  const handleClosePriceDialog = () => {
    setOpenPriceDialog(false);
    setSelectedProduct(null);
    setPriceEditId(null);
    priceReset({ pricePerTrolley: '', effectiveFrom: '', effectiveTo: '' });
  };

  const handlePriceSubmit = async (data) => {
    try {
      const priceData = {
        pricePerTrolley: parseFloat(data.pricePerTrolley),
        effectiveFrom: data.effectiveFrom,
        effectiveTo: data.effectiveTo || null,
      };
      if (priceEditId) {
        await productApi.updatePrice(priceEditId, priceData);
        enqueueSnackbar('Price updated', { variant: 'success' });
      } else {
        await productApi.addPrice(selectedProduct.id, priceData);
        enqueueSnackbar('Price added', { variant: 'success' });
      }
      handleClosePriceDialog();
      // Refresh
      const res = await productApi.getPriceHistory(selectedProduct.id);
      setPriceHistory(prev => ({ ...prev, [selectedProduct.id]: res.data?.data || [] }));
      await loadProducts();
    } catch (e) {
      enqueueSnackbar(e.response?.data?.message || 'Failed to save price', { variant: 'error' });
    }
  };

  const handleDeletePrice = async (priceId, productId) => {
    try {
      await productApi.deletePrice(priceId);
      enqueueSnackbar('Price deleted', { variant: 'success' });
      const res = await productApi.getPriceHistory(productId);
      setPriceHistory(prev => ({ ...prev, [productId]: res.data?.data || [] }));
      await loadProducts();
    } catch (e) {
      enqueueSnackbar(e.response?.data?.message || 'Failed to delete price', { variant: 'error' });
    }
  };

  // ── KPI ──
  const activeCount = products.filter(p => p.active).length;
  const totalPriceRecords = Object.values(priceHistory).flat().length;

  // ── Product Grid Columns ──
  const columns = [
    { field: 'productCode', headerName: 'Code', width: 120 },
    { field: 'name', headerName: 'Product Name', width: 200 },
    {
      field: 'currentPricePerTrolley',
      headerName: 'Current Price/Trolley',
      width: 160,
      renderCell: (params) => params?.value
        ? `₹${params.value.toLocaleString()}`
        : <Chip label="No Price" size="small" color="warning" />,
    },
    { field: 'bricksPerTrolley', headerName: 'Bricks/Trolley', width: 130 },
    {
      field: 'active',
      headerName: 'Status',
      width: 100,
      renderCell: (params) => (
        <Chip label={params.value ? 'Active' : 'Inactive'} color={STATUS_COLORS[params.value]} size="small" />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 320,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
          <Tooltip title="View/Edit Prices">
            <IconButton size="small" onClick={() => toggleExpand(params.row.id)} color="primary">
              {expandedProducts[params.row.id] ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Add Price">
            <IconButton size="small" onClick={() => handleOpenPriceDialog(params.row)} disabled={!hasEntitlement('PRODUCT_PRICE_CREATE')}>
              <AddCircleIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit Product">
            <IconButton size="small" onClick={() => handleOpenProductDialog(params.row)} disabled={!hasEntitlement('PRODUCT_UPDATE')}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={params.row.active ? 'Deactivate' : 'Activate'}>
            <IconButton size="small" onClick={() => handleToggleActive(params.row)} disabled={!hasEntitlement('PRODUCT_UPDATE')}>
              {params.row.active ? <RemoveCircleIcon fontSize="small" color="error" /> : <AddCircleIcon fontSize="small" color="success" />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Product">
            <IconButton size="small" onClick={() => handleDeleteProduct(params.row.id)} disabled={!hasEntitlement('PRODUCT_DELETE')} color="error">
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>Products & Prices</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Manage brick quality products and their pricing history
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenProductDialog()} disabled={!hasEntitlement('PRODUCT_CREATE')}>
          Add Product
        </Button>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <Card>
            <CardContent>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{activeCount}</Typography>
              <Typography variant="body2" color="text.secondary">Active Products</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card>
            <CardContent>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{products.length - activeCount}</Typography>
              <Typography variant="body2" color="text.secondary">Inactive Products</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card>
            <CardContent>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{totalPriceRecords}</Typography>
              <Typography variant="body2" color="text.secondary">Price Records</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card>
            <CardContent>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {products.filter(p => p.currentPricePerTrolley != null).length}
              </Typography>
              <Typography variant="body2" color="text.secondary">With Current Price</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Product Grid */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Box sx={{ height: isMobile ? 400 : 480, px: 2, pb: 2, pt: 2 }}>
          <DataGrid
            rows={products}
            columns={columns}
            paginationMode="server"
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            rowCount={totalRows}
            pageSizeOptions={[10, 25, 50]}
            loading={loading}
            disableColumnMenu
            density="standard"
            getRowId={(row) => row.id}
            sx={{
              border: 'none',
              '& .MuiDataGrid-columnHeaders': { fontWeight: 600, bgcolor: 'grey.50' },
              '& .MuiDataGrid-cell': { borderBottom: '1px solid', borderColor: 'divider' },
            }}
          />
        </Box>
      </Paper>

      {/* Expanded Price History per Product */}
      {products.filter(p => expandedProducts[p.id]).map((product) => {
        const history = priceHistory[product.id] || [];
        return (
          <Paper key={product.id} sx={{ mb: 2, p: 2, border: `2px solid ${theme.palette.primary.main}` }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  {product.productCode} — {product.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {product.active ? 'Active' : 'Inactive'} · ₹{product.currentPricePerTrolley?.toLocaleString()}/trolley · {product.bricksPerTrolley} bricks/trolley
                </Typography>
              </Box>
              <Button
                variant="outlined"
                size="small"
                startIcon={<AddIcon />}
                onClick={() => handleOpenPriceDialog(product)}
                disabled={!hasEntitlement('PRODUCT_PRICE_CREATE')}
              >
                Add Price
              </Button>
            </Box>
            {priceLoading && !history.length ? (
              <Typography color="text.secondary">Loading price history...</Typography>
            ) : history.length === 0 ? (
              <Alert severity="info">No price records. Click "Add Price" to configure pricing.</Alert>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>From</TableCell>
                      <TableCell>To</TableCell>
                      <TableCell>Price/Trolley</TableCell>
                      <TableCell>Price/Brick</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {history.map((price) => (
                      <TableRow key={price.id} hover>
                        <TableCell>{price.effectiveFrom}</TableCell>
                        <TableCell>{price.effectiveTo || '—'}</TableCell>
                        <TableCell>₹{price.pricePerTrolley?.toLocaleString()}</TableCell>
                        <TableCell>₹{price.pricePerBrick?.toFixed(4)}</TableCell>
                        <TableCell>
                          <Chip
                            label={getPriceStatus(price).label}
                            color={getPriceStatus(price).color}
                            size="small"
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                            <Tooltip title="Edit">
                              <IconButton size="small" onClick={() => handleOpenPriceDialog(product, price)} disabled={!hasEntitlement('PRODUCT_PRICE_UPDATE')}>
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete">
                              <IconButton size="small" onClick={() => handleDeletePrice(price.id, product.id)} disabled={!hasEntitlement('PRODUCT_PRICE_DELETE')} color="error">
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        );
      })}

      {/* Product Dialog */}
      <Dialog open={openProductDialog} onClose={() => setOpenProductDialog(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingProductId ? 'Edit Product' : 'Add New Product'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller name="productCode" control={productControl} render={({ field }) => (
            <TextField {...field} label="Product Code" error={!!productErrors.productCode} helperText={productErrors.productCode?.message} disabled={!!editingProductId} />
          )} />
          <Controller name="name" control={productControl} render={({ field }) => (
            <TextField {...field} label="Product Name" error={!!productErrors.name} helperText={productErrors.name?.message} />
          )} />
          <Controller name="description" control={productControl} render={({ field }) => (
            <TextField {...field} label="Description" multiline rows={2} error={!!productErrors.description} helperText={productErrors.description?.message} />
          )} />
          <Controller name="bricksPerTrolley" control={productControl} render={({ field }) => (
            <TextField {...field} label="Bricks Per Trolley" type="number" InputProps={{ inputProps: { min: 1 } }} error={!!productErrors.bricksPerTrolley} helperText={productErrors.bricksPerTrolley?.message} />
          )} />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenProductDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={productHandleSubmit(handleProductSubmit)} disabled={loading}>
            {editingProductId ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Price Dialog */}
      <Dialog open={openPriceDialog} onClose={handleClosePriceDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{priceEditId ? `Edit Price — ${selectedProduct?.productCode}` : `Add Price — ${selectedProduct?.productCode}`}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller name="pricePerTrolley" control={priceControl} render={({ field }) => (
            <TextField {...field} label="Price per Trolley (₹)" type="number" InputProps={{ inputProps: { min: 0.01, step: 0.01 } }} error={!!priceErrors.pricePerTrolley} helperText={priceErrors.pricePerTrolley?.message} fullWidth />
          )} />
          <Controller name="effectiveFrom" control={priceControl} render={({ field }) => (
            <TextField {...field} label="Effective From" type="date" InputLabelProps={{ shrink: true }} error={!!priceErrors.effectiveFrom} helperText={priceErrors.effectiveFrom?.message} fullWidth />
          )} />
          <Controller name="effectiveTo" control={priceControl} render={({ field }) => (
            <TextField {...field} label="Effective To (optional)" type="date" InputLabelProps={{ shrink: true }} fullWidth />
          )} />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleClosePriceDialog}>Cancel</Button>
          <Button variant="contained" onClick={priceHandleSubmit(handlePriceSubmit)} disabled={priceLoading}>
            {priceEditId ? 'Update' : 'Add Price'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ProductPricesPage;
