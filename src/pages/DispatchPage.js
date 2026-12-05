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
  LocalShipping as ShippingIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';

const dispatchSchema = yup.object({
  dispatchCode: yup.string().required('Dispatch code is required').max(50),
  orderId: yup.string().required('Order is required'),
  dispatchDate: yup.date().required('Dispatch date is required'),
  expectedDeliveryDate: yup.date().required('Expected delivery date is required'),
  vehicleNumber: yup.string().required('Vehicle number is required').max(20),
  driverName: yup.string().required('Driver name is required').max(100),
  driverMobile: yup.string().required('Driver mobile is required').max(20),
  status: yup.string().required('Status is required'),
  notes: yup.string().max(500),
});

const SAMPLE_DISPATCH = [
  {
    id: 1,
    dispatchCode: 'DISP-001',
    orderId: 'ORD-001',
    orderCode: 'ORD-001',
    customerName: 'ABC Construction',
    dispatchDate: '2026-09-20',
    expectedDeliveryDate: '2026-09-25',
    vehicleNumber: 'MH-01-AB-1234',
    driverName: 'Rajesh Singh',
    driverMobile: '9876543210',
    quantity: 50000,
    status: 'Delivered',
  },
  {
    id: 2,
    dispatchCode: 'DISP-002',
    orderId: 'ORD-002',
    orderCode: 'ORD-002',
    customerName: 'XYZ Builders',
    dispatchDate: '2026-09-22',
    expectedDeliveryDate: '2026-09-28',
    vehicleNumber: 'MH-01-CD-5678',
    driverName: 'Priya Patel',
    driverMobile: '9876543211',
    quantity: 75000,
    status: 'In Transit',
  },
  {
    id: 3,
    dispatchCode: 'DISP-003',
    orderId: 'ORD-003',
    orderCode: 'ORD-003',
    customerName: 'PQR Industries',
    dispatchDate: '2026-09-25',
    expectedDeliveryDate: '2026-10-05',
    vehicleNumber: 'MH-01-EF-9012',
    driverName: 'Amit Kumar',
    driverMobile: '9876543212',
    quantity: 120000,
    status: 'Pending',
  },
];

const DISPATCH_STATUSES = ['Pending', 'Loaded', 'In Transit', 'Delivered', 'Cancelled'];

const SAMPLE_ORDERS = [
  { id: 'ORD-001', code: 'ORD-001', customer: 'ABC Construction' },
  { id: 'ORD-002', code: 'ORD-002', customer: 'XYZ Builders' },
  { id: 'ORD-003', code: 'ORD-003', customer: 'PQR Industries' },
];

const getStatusColor = (status) => {
  switch (status) {
    case 'Delivered':
      return 'success';
    case 'In Transit':
      return 'info';
    case 'Loaded':
      return 'warning';
    case 'Pending':
      return 'default';
    case 'Cancelled':
      return 'error';
    default:
      return 'default';
  }
};

export const DispatchPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [dispatch, setDispatch] = useState(SAMPLE_DISPATCH);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [viewDialog, setViewDialog] = useState(false);
  const [selectedDispatch, setSelectedDispatch] = useState(null);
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
    resolver: yupResolver(dispatchSchema),
    defaultValues: {
      dispatchCode: '',
      orderId: '',
      dispatchDate: '',
      expectedDeliveryDate: '',
      vehicleNumber: '',
      driverName: '',
      driverMobile: '',
      status: 'Pending',
      notes: '',
    },
  });

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      if (editingId) {
        enqueueSnackbar('Dispatch updated successfully', { variant: 'success' });
      } else {
        enqueueSnackbar('Dispatch created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save dispatch', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (item = null) => {
    if (item) {
      setEditingId(item.id);
      reset(item);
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

  const handleViewDispatch = (item) => {
    setSelectedDispatch(item);
    setViewDialog(true);
  };

  const handleCloseViewDialog = () => {
    setViewDialog(false);
    setSelectedDispatch(null);
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleDelete = (id) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    setDispatch(dispatch.filter((d) => d.id !== deletingId));
    enqueueSnackbar('Dispatch record deleted successfully', { variant: 'success' });
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  // Calculate metrics
  const deliveredCount = dispatch.filter((d) => d.status === 'Delivered').length;
  const inTransitCount = dispatch.filter((d) => d.status === 'In Transit').length;
  const pendingCount = dispatch.filter((d) => d.status === 'Pending').length;
  const totalQuantityDispatched = dispatch
    .filter((d) => d.status === 'Delivered')
    .reduce((sum, d) => sum + d.quantity, 0);

  const columns = [
    { field: 'dispatchCode', headerName: 'Dispatch #', width: 120 },
    { field: 'orderCode', headerName: 'Order #', width: 110 },
    { field: 'customerName', headerName: 'Customer', width: 150 },
    { field: 'dispatchDate', headerName: 'Dispatch Date', width: 130 },
    { field: 'vehicleNumber', headerName: 'Vehicle', width: 130 },
    { field: 'driverName', headerName: 'Driver', width: 130 },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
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
              onClick={() => handleViewDispatch(params.row)}
            >
              <ShippingIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit">
            <IconButton
              size="small"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('DISPATCH_UPDATE')}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              onClick={() => handleDelete(params.id)}
              disabled={!hasEntitlement('DISPATCH_UPDATE')}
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
            Dispatch
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Track shipments and delivery status
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('DISPATCH_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          New Dispatch
        </Button>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.success.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Delivered
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.success.main }}>
                {deliveredCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.info.main}` }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                In Transit
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.info.main }}>
                {inTransitCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Pending
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {pendingCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Dispatched
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {totalQuantityDispatched.toLocaleString()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          placeholder="Search dispatch by code, order, or customer..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          InputProps={{
            startAdornment: <SearchIcon sx={{ mr: 1, color: theme.palette.text.secondary }} />,
          }}
          size="small"
        />
      </Paper>

      {/* Data Grid */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Box sx={{ height: isMobile ? 400 : 600, px: 2, pb: 2, pt: 2 }}>
          <DataGrid
            rows={dispatch}
            columns={columns}
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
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

      {/* Create/Edit Dispatch Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingId ? 'Edit Dispatch' : 'Create New Dispatch'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller
            name="dispatchCode"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Dispatch Code"
                error={!!errors.dispatchCode}
                helperText={errors.dispatchCode?.message}
                disabled={!!editingId}
              />
            )}
          />

          <Controller
            name="orderId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Order"
                select
                error={!!errors.orderId}
                helperText={errors.orderId?.message}
              >
                {SAMPLE_ORDERS.map((order) => (
                  <MenuItem key={order.id} value={order.id}>
                    {order.code} - {order.customer}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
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
            <Grid item xs={12} sm={6}>
              <Controller
                name="expectedDeliveryDate"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Expected Delivery"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.expectedDeliveryDate}
                    helperText={errors.expectedDeliveryDate?.message}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Controller
            name="vehicleNumber"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Vehicle Number"
                error={!!errors.vehicleNumber}
                helperText={errors.vehicleNumber?.message}
              />
            )}
          />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="driverName"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Driver Name"
                    fullWidth
                    error={!!errors.driverName}
                    helperText={errors.driverName?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="driverMobile"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Driver Mobile"
                    fullWidth
                    error={!!errors.driverMobile}
                    helperText={errors.driverMobile?.message}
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
                {DISPATCH_STATUSES.map((status) => (
                  <MenuItem key={status} value={status}>
                    {status}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />

          <Controller
            name="notes"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Notes"
                multiline
                rows={2}
                error={!!errors.notes}
                helperText={errors.notes?.message}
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

      {/* View Dispatch Dialog */}
      <Dialog open={viewDialog} onClose={handleCloseViewDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>Dispatch Details</DialogTitle>
        {selectedDispatch && (
          <DialogContent sx={{ pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Dispatch Code
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedDispatch.dispatchCode}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Order Code
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedDispatch.orderCode}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Vehicle
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedDispatch.vehicleNumber}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Driver
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedDispatch.driverName}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Dispatch Date
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedDispatch.dispatchDate}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Expected Delivery
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {selectedDispatch.expectedDeliveryDate}
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  Status
                </Typography>
                <Box sx={{ mt: 0.5 }}>
                  <Chip
                    label={selectedDispatch.status}
                    color={getStatusColor(selectedDispatch.status)}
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
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Dispatch Record</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Are you sure you want to delete this dispatch record? This action cannot be undone.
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

export default DispatchPage;
