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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Tabs,
  Tab,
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
import { supplierApi } from '../services/api';
import SupplierPaymentsTab from '../components/SupplierPaymentsTab';

const supplierSchema = yup.object({
  supplierCode: yup.string().max(50).notRequired(),
  name: yup.string().required('Name is required').max(200),
  mobile: yup
    .string()
    .required('Mobile number is required')
    .matches(/^[0-9]{10}$/, 'Mobile number must be 10 digits'),
  address: yup.string().max(500).notRequired(),
  gstin: yup.string().max(15).notRequired(),
  supplierType: yup.string().required('Supplier type is required'),
  openingBalance: yup
    .number()
    .transform((val) => (isNaN(val) ? 0 : val))
    .min(0, 'Opening balance must be non-negative'),
});

const SUPPLIER_TYPES = [
  { label: 'Coal', value: 'COAL' },
  { label: 'Soil', value: 'SOIL' },
  { label: 'Wood', value: 'WOOD' },
  { label: 'Diesel', value: 'DIESEL' },
  { label: 'Labour', value: 'LABOUR' },
  { label: 'Other', value: 'OTHER' },
];

export const SuppliersPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [totalRows, setTotalRows] = useState(0);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState(null);
  const [tabValue, setTabValue] = useState(0);

  const handleRowClick = (params) => {
    setSelectedSupplierId(params.id);
    setTabValue(1);
  };

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(supplierSchema),
    defaultValues: {
      supplierCode: '',
      name: '',
      mobile: '',
      address: '',
      gstin: '',
      supplierType: 'COAL',
      openingBalance: 0,
    },
  });

  const loadSuppliers = useCallback(async () => {
    try {
      setLoading(true);
      const response = await supplierApi.getAll(paginationModel.page, paginationModel.pageSize, searchText);
      const data = response.data.data;
      setSuppliers(data.content || []);
      setTotalRows(data.totalElements || 0);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load suppliers', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, searchText, enqueueSnackbar]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      if (editingId) {
        const updateData = {
          name: data.name,
          mobile: data.mobile,
          address: data.address || null,
          gstin: data.gstin || null,
          supplierType: data.supplierType,
          openingBalance: data.openingBalance || 0,
        };
        await supplierApi.update(editingId, updateData);
        enqueueSnackbar('Supplier updated successfully', { variant: 'success' });
      } else {
        const createData = {
          name: data.name,
          mobile: data.mobile,
          address: data.address || null,
          gstin: data.gstin || null,
          supplierType: data.supplierType,
          openingBalance: data.openingBalance || 0,
        };
        await supplierApi.create(createData);
        enqueueSnackbar('Supplier created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
      await loadSuppliers();
    } catch (error) {
      console.error('Create supplier error:', error);
      console.error('Error response:', error.response?.data);
      enqueueSnackbar(error.response?.data?.message || 'Failed to save supplier', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (supplier = null) => {
    if (supplier) {
      setEditingId(supplier.id);
      reset({
        supplierCode: supplier.supplierCode || '',
        name: supplier.name || '',
        mobile: supplier.mobile || '',
        address: supplier.address || '',
        gstin: supplier.gstin || '',
        supplierType: supplier.supplierType || 'COAL',
        openingBalance: supplier.openingBalance || 0,
      });
    } else {
      // Leave supplierCode empty — backend auto-generates it
      reset({
        supplierCode: '',
        name: '',
        mobile: '',
        address: '',
        gstin: '',
        supplierType: 'COAL',
        openingBalance: 0,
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

  const handleToggleStatus = async (id, currentStatus) => {
    try {
      if (currentStatus) {
        await supplierApi.deactivate(id);
        enqueueSnackbar('Supplier deactivated', { variant: 'success' });
      } else {
        await supplierApi.activate(id);
        enqueueSnackbar('Supplier activated', { variant: 'success' });
      }
      await loadSuppliers();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to update status', { variant: 'error' });
    }
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    try {
      setLoading(true);
      await supplierApi.delete(deletingId);
      enqueueSnackbar('Supplier deleted successfully', { variant: 'success' });
      setDeleteDialogOpen(false);
      setDeletingId(null);
      await loadSuppliers();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete supplier', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const columns = [
    { field: 'supplierCode', headerName: 'Code', width: 130 },
    { field: 'name', headerName: 'Name', width: 180 },
    { field: 'mobile', headerName: 'Mobile', width: 130 },
    { field: 'supplierType', headerName: 'Type', width: 120 },
    {
      field: 'openingBalance',
      headerName: 'Opening Balance',
      width: 130,
      renderCell: (params) => (params.value ? `₹${Number(params.value).toLocaleString()}` : '-'),
    },
    {
      field: 'active',
      headerName: 'Status',
      width: 110,
      renderCell: (params) => (
        <Chip
          label={params.value ? 'Active' : 'Inactive'}
          color={params.value ? 'success' : 'default'}
          size="small"
          onClick={() => handleToggleStatus(params.id, params.value)}
          sx={{ cursor: 'pointer' }}
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 100,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="Edit">
            <IconButton
              size="small"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('SUPPLIER_UPDATE')}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              onClick={() => handleDelete(params.id)}
              disabled={!hasEntitlement('SUPPLIER_DELETE')}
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
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Suppliers
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Manage suppliers and vendors
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('SUPPLIER_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add Supplier
        </Button>
      </Box>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2 }}>
        <TextField
          fullWidth
          placeholder="Search suppliers by name, code, or mobile..."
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

      {/* Data Grid with Tabs */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tab label="Supplier List" />
          <Tab label="Payments" />
        </Tabs>

        {tabValue === 0 && (
          <Box sx={{ height: isMobile ? 400 : 600, px: 2, pb: 2, pt: 2 }}>
            <DataGrid
              rows={suppliers}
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
              onRowClick={handleRowClick}
              sx={{
                border: 'none',
                '& .MuiDataGrid-columnHeaders': { fontWeight: 600, bgcolor: 'grey.50' },
                '& .MuiDataGrid-cell': { borderBottom: '1px solid', borderColor: 'divider' },
                '& .MuiDataGrid-row': { cursor: 'pointer' },
                '& .MuiDataGrid-row:hover': { backgroundColor: 'rgba(0,0,0,0.04)' },
              }}
            />
            {!suppliers.length && !loading && (
              <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  No suppliers found. Add a supplier first.
                </Typography>
              </Box>
            )}
          </Box>
        )}

        {tabValue === 1 && selectedSupplierId && (
          <Box sx={{ p: 2 }}>
            <SupplierPaymentsTab supplierId={selectedSupplierId} />
          </Box>
        )}

        {tabValue === 1 && !selectedSupplierId && (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography variant="body1" color="text.secondary" gutterBottom>
              Select a supplier to view payments
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Click on any supplier row in the Supplier List tab
            </Typography>
          </Box>
        )}
      </Paper>

      {/* Supplier Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <form onSubmit={handleSubmit(onSubmit)}>
        <DialogTitle>{editingId ? 'Edit Supplier' : 'Add New Supplier'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller
            name="name"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Name"
                fullWidth
                error={!!errors.name}
                helperText={errors.name?.message}
              />
            )}
          />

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
                inputProps={{ maxLength: 10 }}
              />
            )}
          />

          <Controller
            name="address"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Address"
                multiline
                rows={2}
                fullWidth
              />
            )}
          />

          <Controller
            name="gstin"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="GSTIN (optional)"
                fullWidth
                inputProps={{ maxLength: 15 }}
              />
            )}
          />

          <Controller
            name="supplierType"
            control={control}
            render={({ field }) => (
              <FormControl fullWidth error={!!errors.supplierType}>
                <InputLabel>Supplier Type</InputLabel>
                <Select {...field} label="Supplier Type">
                  {SUPPLIER_TYPES.map((type) => (
                    <MenuItem key={type.value} value={type.value}>
                      {type.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          />

          <Controller
            name="openingBalance"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Opening Balance (₹)"
                type="number"
                fullWidth
                error={!!errors.openingBalance}
                helperText={errors.openingBalance?.message}
                inputProps={{ step: '0.01' }}
                onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
              />
            )}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            type="submit"
            loading={loading}
          >
            {editingId ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={cancelDelete} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Supplier</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Are you sure you want to delete this supplier? This action cannot be undone and all related records will be permanently removed.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={cancelDelete} color="inherit">Cancel</Button>
          <Button onClick={confirmDelete} color="error" variant="contained" loading={loading}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default SuppliersPage;
