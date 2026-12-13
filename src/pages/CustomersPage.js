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
  Chip,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
  Block as BlockIcon,
  CheckCircle as CheckCircleIcon,
  RemoveCircle as RemoveCircleIcon,
  List as ListIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { customerApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const customerSchema = yup.object({
  customerCode: yup.string().max(50).transform((val) => (val === '' ? undefined : val)).notRequired(),
  name: yup.string().required('Name is required').max(200),
  mobile: yup.string().required('Mobile is required').matches(/^[0-9]{10}$/, 'Mobile number must be 10 digits'),
  alternateMobile: yup.string().transform((val) => (val === '' ? undefined : val)).matches(/^[0-9]{10}$/, 'Alternate mobile number must be 10 digits').notRequired(),
  address: yup.string().transform((val) => (val === '' ? undefined : val)).notRequired(),
  village: yup.string().max(100).transform((val) => (val === '' ? undefined : val)).notRequired(),
  district: yup.string().max(100).transform((val) => (val === '' ? undefined : val)).notRequired(),
  state: yup.string().max(100).transform((val) => (val === '' ? undefined : val)).notRequired(),
  gstin: yup.string().transform((val) => (val === '' ? undefined : val)).matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format').notRequired(),
  creditLimit: yup.number().transform((val) => (isNaN(val) ? 0 : val)).min(0),
  openingBalance: yup.number().transform((val) => (isNaN(val) ? 0 : val)).min(0),
});

export const CustomersPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 10,
    page: 0,
  });
  const [totalRows, setTotalRows] = useState(0);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(customerSchema),
    defaultValues: {
      customerCode: '',
      name: '',
      mobile: '',
      alternateMobile: '',
      address: '',
      village: '',
      district: '',
      state: '',
      gstin: '',
      creditLimit: 0,
      openingBalance: 0,
    },
  });

  // Load customers
  const loadCustomers = useCallback(async () => {
    try {
      setLoading(true);
      const activeParam = showAll ? null : true;
      console.log('loadCustomers called, showAll:', showAll, 'activeParam:', activeParam);
      const response = await customerApi.getAll(paginationModel.page, paginationModel.pageSize, searchText, activeParam);
      console.log('Full response:', response);
      console.log('Content length:', response.data?.data?.content?.length);
      const data = response.data?.data || {};
      setCustomers(data.content || []);
      setTotalRows(data.totalElements || 0);
      setLoading(false);
    } catch (error) {
      console.error('loadCustomers error:', error);
      enqueueSnackbar('Failed to load customers', { variant: 'error' });
      setLoading(false);
    }
  }, [showAll, paginationModel.page, paginationModel.pageSize, searchText, enqueueSnackbar]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      // Normalize empty strings to undefined for optional fields
      const normalizedData = {
        ...data,
        customerCode: data.customerCode || undefined,
        alternateMobile: data.alternateMobile || undefined,
        address: data.address || undefined,
        village: data.village || undefined,
        district: data.district || undefined,
        state: data.state || undefined,
        gstin: data.gstin || undefined,
      };
      if (editingId) {
        await customerApi.update(editingId, normalizedData);
        enqueueSnackbar('Customer updated successfully', { variant: 'success' });
      } else {
        await customerApi.create(normalizedData);
        enqueueSnackbar('Customer created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
      // Refresh customers after create/update
      const response = await customerApi.getAll(paginationModel.page, paginationModel.pageSize, searchText, true);
      const resData = response.data?.data || {};
      setCustomers(resData.content || []);
      setTotalRows(resData.totalElements || 0);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save customer', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (customer = null) => {
    if (customer) {
      setEditingId(customer.id);
      reset(customer);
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

  const confirmDelete = async () => {
    try {
      await customerApi.delete(deletingId);
      enqueueSnackbar('Customer deactivated (soft delete) — historical records preserved', { variant: 'success' });
      const response = await customerApi.getAll(paginationModel.page, paginationModel.pageSize, searchText, true);
      setCustomers(response.data.data.content);
      setDeleteDialogOpen(false);
      setDeletingId(null);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete customer', { variant: 'error' });
    }
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const handleToggleStatus = async (id, currentStatus) => {
    try {
      if (currentStatus) {
        await customerApi.deactivate(id);
        enqueueSnackbar('Customer deactivated', { variant: 'success' });
      } else {
        await customerApi.activate(id);
        enqueueSnackbar('Customer activated', { variant: 'success' });
      }
      // Refresh customers after status change
      const response = await customerApi.getAll(paginationModel.page, paginationModel.pageSize, searchText, showAll ? null : true);
      setCustomers(response.data.data.content);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to update status', { variant: 'error' });
    }
  };

  const columns = [
    { field: 'customerCode', headerName: 'Code', width: 120 },
    { field: 'name', headerName: 'Name', width: 150 },
    { field: 'mobile', headerName: 'Mobile', width: 130 },
    { field: 'district', headerName: 'District', width: 120 },
    { field: 'state', headerName: 'State', width: 120 },
    {
      field: 'active',
      headerName: 'Status',
      width: 100,
      renderCell: (params) => (
        <Chip
          label={params.value ? 'Active' : 'Inactive'}
          color={params.value ? 'success' : 'default'}
          size="small"
        />
      ),
    },
    {
      field: 'creditLimit',
      headerName: 'Credit Limit',
      width: 130,
      renderCell: (params) => `₹${params.value?.toLocaleString() || '0'}`,
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 200,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Tooltip title="View">
            <IconButton
              size="small"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('CUSTOMER_UPDATE')}
            >
              <ViewIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit">
            <IconButton
              size="small"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('CUSTOMER_UPDATE')}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={params.row.active ? 'Deactivate' : 'Activate'}>
            <IconButton
              size="small"
              onClick={() => handleToggleStatus(params.id, params.row.active)}
              disabled={!hasEntitlement('CUSTOMER_UPDATE')}
              color={params.row.active ? 'warning' : 'success'}
            >
              {params.row.active ? <BlockIcon fontSize="small" /> : <CheckCircleIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              onClick={() => handleDelete(params.id)}
              disabled={!hasEntitlement('CUSTOMER_DELETE')}
              color="error"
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
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Customers
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Manage customer information and details
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button
            size="small"
            variant={showAll ? 'contained' : 'outlined'}
            color={showAll ? 'primary' : 'inherit'}
            onClick={() => {
              setShowAll(prev => {
                const newVal = !prev;
                console.log('showAll toggled:', prev, '->', newVal);
                return newVal;
              });
            }}
            startIcon={showAll ? <RemoveCircleIcon /> : <ListIcon />}
            sx={{ whiteSpace: 'nowrap' }}
          >
            {showAll ? 'Hide Inactive' : 'Show Inactive'}
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
            disabled={!hasEntitlement('CUSTOMER_CREATE')}
            sx={{ whiteSpace: 'nowrap' }}
          >
            Add Customer
          </Button>
        </Box>
      </Box>

      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          placeholder="Search customers by name, code, or mobile..."
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setPaginationModel((m) => ({ ...m, page: 0 }));
          }}
          InputProps={{
            startAdornment: <SearchIcon sx={{ mr: 1, color: theme.palette.text.secondary }} />
          }}
          size="small"
        />
      </Paper>

      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Box sx={{ height: isMobile ? 400 : 600, px: 2, pb: 2, pt: 2 }}>
          <DataGrid
            rows={customers}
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

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingId ? 'Edit Customer' : 'Add New Customer'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller
            name="name"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Customer Name"
                error={!!errors.name}
                helperText={errors.name?.message}
              />
            )}
          />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="mobile"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Mobile"
                    fullWidth
                    error={!!errors.mobile}
                    helperText={errors.mobile?.message}
                    inputProps={{ type: 'tel' }}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="alternateMobile"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Alternate Mobile"
                    fullWidth
                    inputProps={{ type: 'tel' }}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Controller
            name="address"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Address"
                multiline
                rows={2}
              />
            )}
          />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="village"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Village"
                    fullWidth
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="district"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="District"
                    fullWidth
                  />
                )}
              />
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="state"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="State"
                    fullWidth
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="gstin"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="GSTIN"
                    fullWidth
                    inputProps={{ type: 'text' }}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="creditLimit"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Credit Limit"
                    type="number"
                    fullWidth
                    error={!!errors.creditLimit}
                    helperText={errors.creditLimit?.message}
                    inputProps={{ type: 'number' }}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="openingBalance"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Opening Balance"
                    type="number"
                    fullWidth
                    error={!!errors.openingBalance}
                    helperText={errors.openingBalance?.message}
                    inputProps={{ type: 'number' }}
                  />
                )}
              />
            </Grid>
          </Grid>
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
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Customer</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Are you sure you want to delete this customer? Their record will be hidden from active views, but all orders, payments, and delivery history will be preserved for accounting purposes.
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

export default CustomersPage;
