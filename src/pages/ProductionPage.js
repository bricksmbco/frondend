import React, { useState } from 'react';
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
  TrendingUp as TrendingUpIcon,
  Factory as FactoryIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';

const productionSchema = yup.object({
  batchCode: yup.string().required('Batch code is required').max(50),
  productId: yup.string().required('Product is required'),
  startDate: yup.date().required('Start date is required'),
  endDate: yup.date().required('End date is required'),
  plannedQuantity: yup.number().min(0, 'Quantity must be positive').required('Planned quantity is required'),
  producedQuantity: yup.number().min(0, 'Quantity must be positive'),
  status: yup.string().required('Status is required'),
});

const SAMPLE_PRODUCTION = [
  {
    id: 1,
    batchCode: 'BATCH-2026-001',
    productCode: 'PROD-001',
    productName: 'Standard Brick',
    startDate: '2026-09-01',
    endDate: '2026-09-10',
    plannedQuantity: 100000,
    producedQuantity: 98500,
    status: 'Completed',
    quality1: 88000,
    quality2: 8500,
    quality3: 1500,
    rejected: 500,
  },
  {
    id: 2,
    batchCode: 'BATCH-2026-002',
    productCode: 'PROD-002',
    productName: 'Fire Brick',
    startDate: '2026-09-05',
    endDate: '2026-09-15',
    plannedQuantity: 50000,
    producedQuantity: 48000,
    status: 'In Progress',
    quality1: 42000,
    quality2: 5000,
    quality3: 1000,
    rejected: 0,
  },
  {
    id: 3,
    batchCode: 'BATCH-2026-003',
    productCode: 'PROD-003',
    productName: 'Hollow Block',
    startDate: '2026-09-15',
    endDate: '2026-09-25',
    plannedQuantity: 75000,
    producedQuantity: 0,
    status: 'Pending',
    quality1: 0,
    quality2: 0,
    quality3: 0,
    rejected: 0,
  },
];

const PRODUCTION_STATUSES = ['Pending', 'In Progress', 'Completed', 'On Hold', 'Cancelled'];

const getStatusColor = (status) => {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'In Progress':
      return 'info';
    case 'Pending':
      return 'default';
    case 'On Hold':
      return 'warning';
    case 'Cancelled':
      return 'error';
    default:
      return 'default';
  }
};

const PRODUCTION_TREND_DATA = [
  { day: 'Sep 1-5', planned: 100000, produced: 98500, quality: 98000 },
  { day: 'Sep 6-10', planned: 150000, produced: 145000, quality: 142000 },
  { day: 'Sep 11-15', planned: 125000, produced: 120000, quality: 117000 },
  { day: 'Sep 16-20', planned: 180000, produced: 175000, quality: 171000 },
  { day: 'Sep 21-25', planned: 200000, produced: 198000, quality: 194000 },
];

export const ProductionPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [production, setProduction] = useState(SAMPLE_PRODUCTION);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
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
    resolver: yupResolver(productionSchema),
    defaultValues: {
      batchCode: '',
      productId: '',
      startDate: '',
      endDate: '',
      plannedQuantity: 0,
      producedQuantity: 0,
      status: 'Pending',
    },
  });

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      if (editingId) {
        enqueueSnackbar('Production batch updated successfully', { variant: 'success' });
      } else {
        enqueueSnackbar('Production batch created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save production batch', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (batch = null) => {
    if (batch) {
      setEditingId(batch.id);
      reset(batch);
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

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleDelete = (id) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    setProduction(production.filter((p) => p.id !== deletingId));
    enqueueSnackbar('Production batch deleted successfully', { variant: 'success' });
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  // Calculate metrics
  const totalPlanned = production.reduce((sum, p) => sum + p.plannedQuantity, 0);
  const totalProduced = production.reduce((sum, p) => sum + p.producedQuantity, 0);
  const efficiency = totalPlanned > 0 ? ((totalProduced / totalPlanned) * 100).toFixed(1) : 0;
  const inProgressCount = production.filter((p) => p.status === 'In Progress').length;

  const columns = [
    { field: 'batchCode', headerName: 'Batch Code', width: 130, getRowId: (row) => row.id },
    { field: 'productName', headerName: 'Product', width: 150, getRowId: (row) => row.id },
    { field: 'startDate', headerName: 'Start Date', width: 120, getRowId: (row) => row.id },
    { field: 'endDate', headerName: 'End Date', width: 120, getRowId: (row) => row.id },
    {
      field: 'plannedQuantity',
      headerName: 'Planned',
      width: 120,
      getRowId: (row) => row.id,
      renderCell: (params) => params.value?.toLocaleString(),
    },
    {
      field: 'producedQuantity',
      headerName: 'Produced',
      width: 120,
      getRowId: (row) => row.id,
      renderCell: (params) => params.value?.toLocaleString(),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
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
          <Tooltip title="Edit">
            <IconButton
              size="small"
              color="primary"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('PRODUCTION_UPDATE')}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              color="error"
              onClick={() => handleDelete(params.id)}
              disabled={!hasEntitlement('PRODUCTION_UPDATE')}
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <FactoryIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0 }}>
              Production
            </Typography>
          </Box>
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
              <Typography color="text.secondary" gutterBottom>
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
              <Typography color="text.secondary" gutterBottom>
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
              <Typography color="text.secondary" gutterBottom>
                Production Efficiency
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.primary.main }}>
                  {efficiency}%
                </Typography>
                <TrendingUpIcon sx={{ color: theme.palette.success.main }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                In Progress
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {inProgressCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Production Trend Chart */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
          Production Trend
        </Typography>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={PRODUCTION_TREND_DATA}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis />
            <RechartsTooltip />
            <Legend />
            <Bar dataKey="planned" fill={theme.palette.info.main} />
            <Bar dataKey="produced" fill={theme.palette.success.main} />
            <Bar dataKey="quality" fill={theme.palette.primary.main} />
          </BarChart>
        </ResponsiveContainer>
      </Paper>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          placeholder="Search batches by code or product name..."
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
          rows={production}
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

      {/* Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingId ? 'Edit Production Batch' : 'Create New Production Batch'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller
            name="batchCode"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Batch Code"
                error={!!errors.batchCode}
                helperText={errors.batchCode?.message}
                disabled={!!editingId}
              />
            )}
          />

          <Controller
            name="productId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Product"
                select
                error={!!errors.productId}
                helperText={errors.productId?.message}
              >
                {SAMPLE_PRODUCTION.map((p) => (
                  <MenuItem key={p.id} value={p.productCode}>
                    {p.productName}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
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
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="endDate"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="End Date"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.endDate}
                    helperText={errors.endDate?.message}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="plannedQuantity"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Planned Quantity"
                    type="number"
                    fullWidth
                    error={!!errors.plannedQuantity}
                    helperText={errors.plannedQuantity?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="producedQuantity"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Produced Quantity"
                    type="number"
                    fullWidth
                    error={!!errors.producedQuantity}
                    helperText={errors.producedQuantity?.message}
                  />
                )}
              />
            </Grid>
          </Grid>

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
                {PRODUCTION_STATUSES.map((status) => (
                  <MenuItem key={status} value={status}>
                    {status}
                  </MenuItem>
                ))}
              </TextField>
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
