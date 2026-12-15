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
  MenuItem,
  CircularProgress,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  CheckCircle as CompleteIcon,
  AssignmentTurnedIn as RecordIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { productionApi, productApi, inventoryApi } from '../services/api';

const PRODUCTION_STATUSES = ['ACTIVE', 'COMPLETED', 'CANCELLED'];
const PRODUCTION_STAGES = ['RAW', 'DRYING', 'LOADING', 'FIRING', 'COOLING', 'UNLOADING', 'COMPLETED'];

const getStatusColor = (status) => {
  switch (status) {
    case 'ACTIVE': return 'info';
    case 'COMPLETED': return 'success';
    case 'CANCELLED': return 'error';
    default: return 'info';
  }
};

export const ProductionPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [production, setProduction] = useState([]);
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);

  const [openOutputDialog, setOpenOutputDialog] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [outputLoading, setOutputLoading] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 10,
    page: 0,
  });
  const [totalRows, setTotalRows] = useState(0);

  // Load production batches from API
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const pRes = await productionApi.getAll(paginationModel.page, paginationModel.pageSize);
      setProduction(pRes.data?.data?.content || []);
      setTotalRows(pRes.data?.data?.totalElements || 0);
    } catch (error) {
      enqueueSnackbar('Failed to load production batches', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, enqueueSnackbar]);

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
      batchNumber: yup.string().required('Batch number is required').max(50),
      productionDate: yup.date().required('Production date is required'),
      rawBrickQuantity: yup.number().min(0, 'Quantity must be positive').required('Raw brick quantity is required'),
      status: yup.string().oneOf(PRODUCTION_STATUSES).required('Status is required'),
      currentStage: yup.string().oneOf(PRODUCTION_STAGES).required('Stage is required'),
    })),
    defaultValues: {
      batchNumber: '',
      productionDate: new Date().toISOString().split('T')[0],
      rawBrickQuantity: 0,
      status: 'ACTIVE',
      currentStage: 'RAW',
    },
    mode: 'onChange',
  });

  const {
    control: outputControl,
    handleSubmit: handleOutputSubmit,
    reset: resetOutput,
    formState: { errors: outputErrors },
  } = useForm({
    resolver: yupResolver(yup.object({
      productId: yup.number().required('Product is required'),
      quantityBricks: yup.number().positive('Quantity must be positive').required('Quantity is required'),
      locationId: yup.number().required('Location is required'),
      sortingDate: yup.date().required('Sorting date is required'),
      remarks: yup.string().nullable(),
    })),
    defaultValues: {
      productId: '',
      quantityBricks: 0,
      locationId: '',
      sortingDate: new Date().toISOString().split('T')[0],
      remarks: '',
    }
  });

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const payload = {
        batchNumber: data.batchNumber,
        productionDate: data.productionDate,
        rawBrickQuantity: data.rawBrickQuantity,
        status: data.status,
        currentStage: data.currentStage,
      };
      if (editingBatch?.id) {
        // Backend handles specific fields in update, but for now we'll use status and stage patches if available
        await productionApi.updateStatus(editingBatch.id, data.status);
        await productionApi.updateStage(editingBatch.id, data.currentStage);
        enqueueSnackbar('Production batch updated successfully', { variant: 'success' });
      } else {
        await productionApi.createBatch(payload);
        enqueueSnackbar('Production batch created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingBatch(null);
      loadData();
    } catch (error) {
      enqueueSnackbar(
        error.response?.data?.message || 'Failed to save production batch',
        { variant: 'error' }
      );
    } finally {
      setLoading(false);
    }
  };

  const onOutputSubmit = async (data) => {
    try {
      setOutputLoading(true);
      if (selectedBatch.currentStage !== 'COMPLETED') {
        // First move to completed, then record output
        await productionApi.completeBatchAndMoveToInventory(selectedBatch.id, data);
        enqueueSnackbar('Batch completed and output moved to inventory', { variant: 'success' });
      } else {
        await productionApi.recordOutputWithLocation(selectedBatch.id, data);
        enqueueSnackbar('Production output recorded successfully', { variant: 'success' });
      }
      setOpenOutputDialog(false);
      resetOutput();
      setSelectedBatch(null);
      loadData();
    } catch (error) {
      enqueueSnackbar(
        error.response?.data?.message || 'Failed to record output',
        { variant: 'error' }
      );
    } finally {
      setOutputLoading(false);
    }
  };

  const handleOpenDialog = (batch = null) => {
    if (batch) {
      setEditingBatch(batch);
      reset({
        batchNumber: batch.batchNumber || '',
        productionDate: batch.productionDate,
        rawBrickQuantity: batch.rawBrickQuantity || 0,
        status: batch.status || 'ACTIVE',
        currentStage: batch.currentStage || 'RAW',
      });
    } else {
      reset({
        batchNumber: `BATCH-${new Date().getTime().toString().slice(-6)}`,
        productionDate: new Date().toISOString().split('T')[0],
        rawBrickQuantity: 0,
        status: 'ACTIVE',
        currentStage: 'RAW',
      });
    }
    setOpenDialog(true);
  };

  const handleOpenOutputDialog = (batch) => {
    setSelectedBatch(batch);
    resetOutput({
      productId: '',
      quantityBricks: batch.rawBrickQuantity || 0,
      locationId: locations[0]?.id || '',
      sortingDate: new Date().toISOString().split('T')[0],
      remarks: `Output from batch ${batch.batchNumber}`,
    });
    setOpenOutputDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    reset();
    setEditingBatch(null);
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleDelete = (id) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    try {
      // productionApi doesn't have delete in api.js currently, assuming it might exist or status update to CANCELLED
      await productionApi.updateStatus(deletingId, 'CANCELLED');
      enqueueSnackbar('Production batch cancelled successfully', { variant: 'success' });
      loadData();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to cancel production batch', { variant: 'error' });
    } finally {
      setDeleteDialogOpen(false);
      setDeletingId(null);
    }
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  // Calculate metrics
  const totalPlanned = production.reduce((sum, p) => sum + (p.rawBrickQuantity || 0), 0);
  const totalProduced = production.reduce((sum, p) => sum + (p.producedQuantity || 0), 0);
  const efficiency = totalPlanned > 0 ? ((totalProduced / totalPlanned) * 100).toFixed(1) : 0;
  const inProgressCount = production.filter((p) => p.status === 'ACTIVE').length;

  const columns = [
    { field: 'batchNumber', headerName: 'Batch #', width: 130 },
    { field: 'productionDate', headerName: 'Date', width: 120 },
    { field: 'currentStage', headerName: 'Stage', width: 120, renderCell: (params) => (
      <Chip label={params.value} size="small" variant="outlined" color="secondary" />
    )},
    {
      field: 'rawBrickQuantity',
      headerName: 'Planned',
      width: 110,
      renderCell: (params) => params.value?.toLocaleString(),
    },
    {
      field: 'producedQuantity',
      headerName: 'Produced',
      width: 110,
      renderCell: (params) => params.value?.toLocaleString() || 0,
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => {
        const s = params.value || 'ACTIVE';
        return (
          <Chip
            label={s}
            color={getStatusColor(s)}
            size="small"
          />
        );
      },
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 200,
      sortable: false,
      renderCell: (params) => {
        const row = params.row;
        const isCompleted = row.status === 'COMPLETED';
        const isCancelled = row.status === 'CANCELLED';

        return (
          <Box sx={{ display: 'flex', gap: 1 }}>
            {!isCompleted && !isCancelled && (
              <Tooltip title="Complete & Move to Inventory">
                <IconButton
                  size="small"
                  color="success"
                  onClick={() => handleOpenOutputDialog(row)}
                  disabled={!hasEntitlement('PRODUCTION_UPDATE')}
                >
                  <CompleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {isCompleted && (
              <Tooltip title="Record Additional Output">
                <IconButton
                  size="small"
                  color="primary"
                  onClick={() => handleOpenOutputDialog(row)}
                  disabled={!hasEntitlement('PRODUCTION_UPDATE')}
                >
                  <RecordIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="Edit">
              <IconButton
                size="small"
                onClick={() => handleOpenDialog(row)}
                disabled={!hasEntitlement('PRODUCTION_UPDATE')}
              >
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {!isCancelled && (
              <Tooltip title="Cancel">
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => handleDelete(row.id)}
                  disabled={!hasEntitlement('PRODUCTION_DELETE')}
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
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Production
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontWeight: 500 }}>
            Monitor and manage production batches
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('PRODUCTION_CREATE')}
          sx={{ whiteSpace: 'nowrap', borderRadius: 2, py: 1.25, px: 2.5, fontWeight: 600 }}
        >
          New Batch
        </Button>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Planned
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {totalPlanned.toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Produced
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {totalProduced.toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.primary.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Yield %
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.primary.main }}>
                  {efficiency}%
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Active Batches
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {inProgressCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          placeholder="Search batches by code..."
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
          rows={production}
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
            '& .MuiDataGrid-root': {
              border: 'none',
            },
            '& .MuiDataGrid-cell': {
              borderBottom: `1px solid ${theme.palette.divider}`,
            },
          }}
        />
      </Paper>

      {/* Create/Edit Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingBatch ? 'Edit Production Batch' : 'Create New Production Batch'}</DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <Controller
              name="batchNumber"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Batch Number"
                  error={!!errors.batchNumber}
                  helperText={errors.batchNumber?.message}
                  fullWidth
                  disabled={!!editingBatch}
                />
              )}
            />

            <Controller
              name="productionDate"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Production Date"
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.productionDate}
                  helperText={errors.productionDate?.message}
                />
              )}
            />

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="rawBrickQuantity"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Planned Quantity"
                      type="number"
                      fullWidth
                      error={!!errors.rawBrickQuantity}
                      helperText={errors.rawBrickQuantity?.message}
                    />
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      select
                      fullWidth
                      label="Status"
                      {...field}
                      error={!!errors.status}
                      helperText={errors.status?.message}
                    >
                      {PRODUCTION_STATUSES.map((status) => (
                        <MenuItem key={status} value={status}>
                          {status}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              <Grid item xs={12}>
                <Controller
                  name="currentStage"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      select
                      fullWidth
                      label="Current Stage"
                      {...field}
                      error={!!errors.currentStage}
                      helperText={errors.currentStage?.message}
                    >
                      {PRODUCTION_STAGES.map((stage) => (
                        <MenuItem key={stage} value={stage}>
                          {stage}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button
              variant="contained"
              type="submit"
              disabled={loading}
            >
              {loading ? <CircularProgress size={24} /> : (editingBatch ? 'Update' : 'Create')}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Record Output Dialog */}
      <Dialog open={openOutputDialog} onClose={() => setOpenOutputDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {selectedBatch?.currentStage === 'COMPLETED' ? 'Record Output' : 'Complete Batch & Move to Inventory'}
        </DialogTitle>
        <form onSubmit={handleOutputSubmit(onOutputSubmit)}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
              Batch: <strong>{selectedBatch?.batchNumber}</strong> | Planned: <strong>{selectedBatch?.rawBrickQuantity}</strong>
            </Typography>

            <Controller
              name="productId"
              control={outputControl}
              render={({ field }) => (
                <TextField
                  select
                  fullWidth
                  label="Product"
                  {...field}
                  error={!!outputErrors.productId}
                  helperText={outputErrors.productId?.message}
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
              name="quantityBricks"
              control={outputControl}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Produced Quantity (Bricks)"
                  type="number"
                  fullWidth
                  error={!!outputErrors.quantityBricks}
                  helperText={outputErrors.quantityBricks?.message}
                />
              )}
            />

            <Controller
              name="locationId"
              control={outputControl}
              render={({ field }) => (
                <TextField
                  select
                  fullWidth
                  label="Inventory Location"
                  {...field}
                  error={!!outputErrors.locationId}
                  helperText={outputErrors.locationId?.message}
                >
                  {locations.map((loc) => (
                    <MenuItem key={loc.id} value={loc.id}>
                      {loc.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />

            <Controller
              name="sortingDate"
              control={outputControl}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Sorting/Entry Date"
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  error={!!outputErrors.sortingDate}
                  helperText={outputErrors.sortingDate?.message}
                />
              )}
            />

            <Controller
              name="remarks"
              control={outputControl}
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
            <Button onClick={() => setOpenOutputDialog(false)} disabled={outputLoading}>Cancel</Button>
            <Button
              variant="contained"
              type="submit"
              color="success"
              disabled={outputLoading}
            >
              {outputLoading ? <CircularProgress size={24} /> : 'Complete & Record'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={cancelDelete} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Cancel Production Batch</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Are you sure you want to cancel this production batch?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={cancelDelete} color="inherit">No</Button>
          <Button onClick={confirmDelete} color="error" variant="contained">Yes, Cancel</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ProductionPage;