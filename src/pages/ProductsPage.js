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
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  PriceCheck as PriceIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { productApi } from '../services/api';
import { getPriceStatus } from '../utils/priceStatus';

const productSchema = yup.object({
  productCode: yup.string().max(50).notRequired(),
  name: yup.string().required('Name is required').max(100),
  description: yup.string().max(500),
  bricksPerTrolley: yup.number().min(1, 'Must be at least 1').required('Bricks per trolley is required'),
});

const priceSchema = yup.object({
  pricePerTrolley: yup.number().min(0.01, 'Price must be > 0').required('Price is required'),
  effectiveFrom: yup.string().required('From date is required'),
  effectiveTo: yup.string().optional(),
});

const STATUS_COLORS = {
  true: 'success',
  false: 'default',
};

export const ProductsPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [totalRows, setTotalRows] = useState(0);

  // Price dialog state
  const [openPriceDialog, setOpenPriceDialog] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [priceHistory, setPriceHistory] = useState([]);
  const [priceEditId, setPriceEditId] = useState(null);
  const [priceLoading, setPriceLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(productSchema),
    defaultValues: {
      productCode: '',
      name: '',
      description: '',
      bricksPerTrolley: 1500,
    },
  });

  const {
    control: priceControl,
    handleSubmit: priceHandleSubmit,
    formState: { errors: priceErrors },
    reset: priceReset,
  } = useForm({
    resolver: yupResolver(priceSchema),
    defaultValues: {
      pricePerTrolley: '',
      effectiveFrom: '',
      effectiveTo: '',
    },
  });

  // Load products from API
  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await productApi.getAll({ activeOnly: true });
      setProducts(response.data?.data || []);
      setTotalRows(response.data?.data?.length || 0);
      setLoading(false);
    } catch (error) {
      enqueueSnackbar('Failed to load products', { variant: 'error' });
      setLoading(false);
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      if (editingId) {
        await productApi.update(editingId, {
          name: data.name,
          description: data.description,
          bricksPerTrolley: data.bricksPerTrolley,
        });
        enqueueSnackbar('Product updated successfully', { variant: 'success' });
      } else {
        await productApi.create({
          name: data.name,
          description: data.description,
          bricksPerTrolley: data.bricksPerTrolley,
        });
        enqueueSnackbar('Product created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
      const response = await productApi.getAll();
      setProducts(response.data?.data || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save product', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (product = null) => {
    if (product) {
      setEditingId(product.id);
      reset({
        productCode: product.productCode,
        name: product.name,
        description: product.description || '',
        bricksPerTrolley: product.bricksPerTrolley || 1500,
      });
    } else {
      reset({
        productCode: '',
        name: '',
        description: '',
        bricksPerTrolley: 1500,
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

  const handleDelete = async (id) => {
    try {
      setLoading(true);
      await productApi.delete(id);
      enqueueSnackbar('Product deactivated (soft delete) — historical records preserved', { variant: 'success' });
      setProducts(products.filter((p) => p.id !== id));
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete product', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // Price dialog handlers
  const handleOpenPriceDialog = async (product) => {
    setSelectedProduct(product);
    setPriceEditId(null);
    priceReset({ pricePerTrolley: '', effectiveFrom: '', effectiveTo: '' });
    setOpenPriceDialog(true);
    try {
      setPriceLoading(true);
      const res = await productApi.getPriceHistory(product.id);
      setPriceHistory(res.data?.data || []);
    } catch {
      setPriceHistory([]);
    } finally {
      setPriceLoading(false);
    }
  };

  const handleClosePriceDialog = () => {
    setOpenPriceDialog(false);
    setSelectedProduct(null);
    setPriceHistory([]);
    setPriceEditId(null);
    priceReset({ pricePerTrolley: '', effectiveFrom: '', effectiveTo: '' });
  };

  const onPriceSubmit = async (data) => {
    try {
      const priceData = {
        pricePerTrolley: parseFloat(data.pricePerTrolley),
        effectiveFrom: data.effectiveFrom,
        effectiveTo: data.effectiveTo || null,
      };

      if (priceEditId) {
        await productApi.updatePrice(priceEditId, priceData);
        enqueueSnackbar('Price updated successfully', { variant: 'success' });
      } else {
        await productApi.addPrice(selectedProduct.id, priceData);
        enqueueSnackbar('Price added successfully', { variant: 'success' });
      }

      priceReset({ pricePerTrolley: '', effectiveFrom: '', effectiveTo: '' });
      setPriceEditId(null);

      const res = await productApi.getPriceHistory(selectedProduct.id);
      setPriceHistory(res.data?.data || []);

      const prodRes = await productApi.getAll();
      setProducts(prodRes.data?.data || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save price', { variant: 'error' });
    }
  };

  const handleEditPrice = (price) => {
    setPriceEditId(price.id);
    priceReset({
      pricePerTrolley: price.pricePerTrolley,
      effectiveFrom: price.effectiveFrom,
      effectiveTo: price.effectiveTo || '',
    });
  };

  const handleDeletePrice = async (priceId) => {
    try {
      await productApi.deletePrice(priceId);
      enqueueSnackbar('Price deleted successfully', { variant: 'success' });
      const res = await productApi.getPriceHistory(selectedProduct.id);
      setPriceHistory(res.data?.data || []);
      const prodRes = await productApi.getAll();
      setProducts(prodRes.data?.data || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete price', { variant: 'error' });
    }
  };

  const columns = [
    { field: 'productCode', headerName: 'Code', width: 120 },
    { field: 'name', headerName: 'Product Name', width: 180 },
    {
      field: 'currentPricePerTrolley',
      headerName: 'Price/Trolley',
      width: 130,
      valueGetter: (params) => params?.currentPricePerTrolley || '-',
      renderCell: (params) => params?.value ? `₹${params.value.toLocaleString()}` : '-',
    },
    {
      field: 'bricksPerTrolley',
      headerName: 'Bricks/Trolley',
      width: 120,
    },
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
      width: 220,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="Manage Prices">
            <IconButton
              size="small"
              onClick={() => handleOpenPriceDialog(params.row)}
              color="primary"
            >
              <PriceIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit">
            <IconButton
              size="small"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('PRODUCT_UPDATE')}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              onClick={() => handleDelete(params.row.id)}
              disabled={!hasEntitlement('PRODUCT_DELETE')}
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
            Products
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Manage brick quality grades and pricing
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('PRODUCT_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add Product
        </Button>
      </Box>

      {/* Data Grid */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Box sx={{ height: isMobile ? 400 : 500, px: 2, pb: 2, pt: 2 }}>
          <DataGrid
            rows={products}
            columns={columns}
            paginationMode="server"
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            rowCount={totalRows}
            pageSizeOptions={[5, 10, 25]}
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
        </Box>
      </Paper>

      {/* Create/Edit Product Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingId ? 'Edit Product' : 'Add New Product'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller
            name="name"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Product Name"
                error={!!errors.name}
                helperText={errors.name?.message}
              />
            )}
          />
          <Controller
            name="description"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Description"
                multiline
                rows={2}
                error={!!errors.description}
                helperText={errors.description?.message}
              />
            )}
          />
          <Controller
            name="bricksPerTrolley"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Bricks Per Trolley"
                type="number"
                fullWidth
                InputProps={{ inputProps: { min: 1 } }}
                error={!!errors.bricksPerTrolley}
                helperText={errors.bricksPerTrolley?.message}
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

      {/* Price Management Dialog */}
      <Dialog
        open={openPriceDialog}
        onClose={handleClosePriceDialog}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle>
          Price Management — {selectedProduct?.productCode} {selectedProduct?.name}
          <IconButton onClick={handleClosePriceDialog} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 3 }}>
          {/* Price Form */}
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: 600 }}>
              {priceEditId ? 'Edit Price' : 'Add New Price'}
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 2, alignItems: 'flex-end' }}>
              <Controller
                name="pricePerTrolley"
                control={priceControl}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Price per Trolley (₹)"
                    type="number"
                    InputProps={{ inputProps: { min: 0.01, step: 0.01 } }}
                    error={!!priceErrors.pricePerTrolley}
                    helperText={priceErrors.pricePerTrolley?.message}
                    fullWidth
                  />
                )}
              />
              <Controller
                name="effectiveFrom"
                control={priceControl}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Effective From"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    error={!!priceErrors.effectiveFrom}
                    helperText={priceErrors.effectiveFrom?.message}
                    fullWidth
                  />
                )}
              />
              <Controller
                name="effectiveTo"
                control={priceControl}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Effective To (optional)"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                  />
                )}
              />
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  variant="outlined"
                  onClick={() => {
                    setPriceEditId(null);
                    priceReset({ pricePerTrolley: '', effectiveFrom: '', effectiveTo: '' });
                  }}
                  disabled={!priceEditId}
                >
                  Cancel
                </Button>
                <Button
                  variant="contained"
                  onClick={priceHandleSubmit(onPriceSubmit)}
                  disabled={priceLoading}
                >
                  {priceEditId ? 'Update' : 'Add Price'}
                </Button>
              </Box>
            </Box>
          </Box>

          <Divider />

          {/* Price History */}
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: 600 }}>
              Price History
            </Typography>
            {priceLoading ? (
              <Typography variant="body2" color="text.secondary">Loading...</Typography>
            ) : priceHistory.length === 0 ? (
              <Alert severity="info">No prices configured yet. Add one above.</Alert>
            ) : (
              <TableContainer component={Paper} variant="outlined">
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
                    {priceHistory.map((price) => (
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
                              <IconButton
                                size="small"
                                onClick={() => handleEditPrice(price)}
                                disabled={!hasEntitlement('PRODUCT_PRICE_UPDATE')}
                              >
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete">
                              <IconButton
                                size="small"
                                onClick={() => handleDeletePrice(price.id)}
                                disabled={!hasEntitlement('PRODUCT_PRICE_DELETE')}
                                color="error"
                              >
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
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleClosePriceDialog}>Close</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ProductsPage;
