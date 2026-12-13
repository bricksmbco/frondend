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
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { productionApi } from '../services/api';

const PRODUCTION_STATUSES = ['ACTIVE', 'COMPLETED', 'CANCELLED'];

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
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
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

  useEffect(() => {
    loadData();
  }, [loadData]);

  const {
    control,
    formState: { errors },
    reset,
    handleSubmit,
  } = useForm({
    resolver: yupResolver(yup.object({
      batchNumber: yup.string().required('Batch number is required').max(50),
      startDate: yup.date().required('Start date is required'),
      rawBrickQuantity: yup.number().min(0, 'Quantity must be positive').required('Raw brick quantity is required'),
      status: yup.string().oneOf(PRODUCTION_STATUSES).required('Status is required'),
    })),
    defaultValues: {
      batchNumber: '',
      startDate: new Date().toISOString().split('T')[0],
      rawBrickQuantity: 0,
      status: 'ACTIVE',
    },
    mode: 'onChange',
  });

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      // Backend CreateProductionBatchRequest: { batchNumber, startDate, rawBrickQuantity, status }
      // producedQuantity and productId are not in the create request - backend auto-assigns
      const payload = {
        batchNumber: data.batchNumber,
        startDate: data.startDate,
        rawBrickQuantity: data.rawBrickQuantity,
        status: data.status,
      };
      if (editingBatch?.id) {
        await productionApi.update(editingBatch.id, payload);
        enqueueSnackbar('Production batch updated successfully', { variant: 'success' });
      } else {
        await productionApi.create(payload);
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

  const handleOpenDialog = (batch = null) => {
    if (batch) {
      setEditingBatch(batch);
      reset({
        batchNumber: batch.batchNumber || '',
        startDate: batch.startDate,
        rawBrickQuantity: batch.rawBrickQuantity || 0,
        status: batch.status || 'ACTIVE',
      });
    } else {
      reset();
    }
    setOpenDialog(true);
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
      await productionApi.delete(deletingId);
      enqueueSnackbar('Production batch deleted successfully', { variant: 'success' });
      setProduction(production.filter((p) => String(p.id) !== String(deletingId)));
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete production batch', { variant: 'error' });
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
    { field: 'batchNumber', headerName: 'Batch #', width: 130, getRowId: (row) => String(row.id) },
    { field: 'productName', headerName: 'Product', width: 150, getRowId: (row) => String(row.id) },
    { field: 'startDate', headerName: 'Start Date', width: 120, getRowId: (row) => String(row.id) },
    {
      field: 'rawBrickQuantity',
      headerName: 'Planned Bricks',
      width: 130,
      getRowId: (row) => String(row.id),
      renderCell: (params) => params.value?.toLocaleString(),
    },
    {
      field: 'producedQuantity',
      headerName: 'Produced',
      width: 120,
      getRowId: (row) => String(row.id),
      renderCell: (params) => params.value?.toLocaleString(),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      getRowId: (row) => String(row.id),
      renderCell: (params) => {
        const s = params.value || params.row.status || 'ACTIVE';
        return /*#__PURE__*/ (
          <Chip
            label={s}
            color={getStatusColor(s)}
            size="small"
            variant="outlined"
          />
        );
      },
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 150,
      sortable: false,
      renderCell: (params) => {
        const row = params.row;
        const hasDelete = hasEntitlement('PRODUCTION_DELETE');
        return (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="Edit">
              <IconButton
                size="small"
                onClick={() => handleOpenDialog(row)}
                disabled={!hasEntitlement('PRODUCTION_UPDATE')}
              >
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {hasDelete && (
              <>
                <Tooltip title="Delete">
                  <IconButton
                    size="small"
                    onClick={() => handleDelete(row.id)}
                    disabled={!hasEntitlement('PRODUCTION_DELETE')}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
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
                Production Efficiency
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.primary.main }}>
                  {efficiency}%
                </Typography>
                <Chip
                  label="▲"
                  color="success"
                  size="small"
                  variant="outlined"
                />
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
          placeholder="Search batches by code or product name..."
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

      {/* Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingBatch ? 'Edit Production Batch' : 'Create New Production Batch'}</DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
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
              />
            )}
          />

          <Controller
            name="startDate"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Start Date"
                type="date"
                fullWidth
                InputLabelProps={{ shrink: true }}
                error={!!errors.startDate}
                helperText={errors.startDate?.message}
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
                    label="Raw Brick Quantity"
                    type="number"
                    min={0}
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
                    value={field.value || ''}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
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
          </Grid>

          {/* producedQuantity and productId omitted from create form - backend auto-assigns */}
          <Grid item xs={12}>
            <Typography variant="body2" sx={{ py: 2, color: theme.palette.text.secondary, fontStyle: 'italic' }}>
              Produced quantity and product assignment are handled by backend after batch creation. To edit these, use the batch edit function.
            </Typography>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            type="submit"
            disabled={loading}
          >
            {editingBatch ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={cancelDelete} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Production Batch</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Are you sure you want to delete this production batch? This action cannot be undone.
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

export default ProductionPage;