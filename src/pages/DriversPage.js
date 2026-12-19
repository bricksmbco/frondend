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
  Checkbox,
  Autocomplete,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  People as PeopleIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { driverApi } from '../services/api';

const driverSchema = yup.object({
  driverCode: yup.string().max(20).notRequired(),
  name: yup.string().required('Name is required').max(100),
  contactNumber: yup
    .string()
    .matches(/^[0-9]{10}$/, 'Contact number must be 10 digits')
    .notRequired(),
  licenseNumber: yup.string().max(50).notRequired(),
  vehicleSpecialization: yup.string().required('Specialization is required'),
  allowedVehicleTypes: yup.array().notRequired(),
});

const SPECIALIZATIONS = [
  { label: 'All vehicles', value: 'ALL' },
  { label: 'Tractor', value: 'TRACTOR' },
  { label: 'Truck', value: 'TRUCK' },
  { label: 'Mini Tractor', value: 'MINI_TRACTOR' },
  { label: 'JCB', value: 'JCB' },
  { label: 'Bulldozer', value: 'BULLDOZER' },
  { label: 'Excavator', value: 'EXCAVATOR' },
  { label: 'Other', value: 'OTHER' },
];

const VEHICLE_TYPES = ['TRACTOR', 'TRUCK', 'TEMPO', 'OTHER', 'JCB', 'MINI_TRACTOR', 'BULLDOZER', 'EXCAVATOR'];

export const DriversPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingDriver, setDeletingDriver] = useState(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(driverSchema),
    defaultValues: {
      driverCode: '',
      name: '',
      contactNumber: '',
      licenseNumber: '',
      vehicleSpecialization: 'ALL',
      allowedVehicleTypes: [],
    },
  });

  const loadDrivers = useCallback(async () => {
    try {
      setLoading(true);
      const response = await driverApi.getAll(paginationModel.page, paginationModel.pageSize);
      setDrivers(response.data.data.content || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load drivers', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel, enqueueSnackbar]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const payload = {
        driverCode: data.driverCode || null,
        name: data.name,
        contactNumber: data.contactNumber || null,
        licenseNumber: data.licenseNumber || null,
        vehicleSpecialization: data.vehicleSpecialization,
        allowedVehicleTypes: data.allowedVehicleTypes || [],
        active: editingDriver ? editingDriver.active : true,
      };
      if (editingDriver) {
        await driverApi.update(editingDriver.id, payload);
        enqueueSnackbar('Driver updated successfully', { variant: 'success' });
      } else {
        await driverApi.create(payload);
        enqueueSnackbar('Driver created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingDriver(null);
      await loadDrivers();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save driver', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (driver = null) => {
    if (driver) {
      setEditingDriver(driver);
      reset({
        driverCode: driver.driverCode || '',
        name: driver.name || '',
        contactNumber: driver.contactNumber || '',
        licenseNumber: driver.licenseNumber || '',
        vehicleSpecialization: driver.vehicleSpecialization || 'ALL',
        allowedVehicleTypes: driver.allowedVehicleTypes || [],
      });
    } else {
      setEditingDriver(null);
      reset({
        driverCode: '',
        name: '',
        contactNumber: '',
        licenseNumber: '',
        vehicleSpecialization: 'ALL',
        allowedVehicleTypes: [],
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingDriver(null);
  };

  const handleDelete = (driver) => {
    setDeletingDriver(driver);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    try {
      setLoading(true);
      await driverApi.delete(deletingDriver.id);
      enqueueSnackbar('Driver deleted successfully', { variant: 'success' });
      setDeleteDialogOpen(false);
      setDeletingDriver(null);
      await loadDrivers();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete driver', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    { field: 'driverCode', headerName: 'Code', width: 120 },
    { field: 'name', headerName: 'Name', width: 160 },
    {
      field: 'contactNumber',
      headerName: 'Contact',
      width: 120,
      renderCell: (params) => params.row.contactNumber || '-',
    },
    {
      field: 'licenseNumber',
      headerName: 'License No.',
      width: 130,
      renderCell: (params) => params.row.licenseNumber || '-',
    },
    {
      field: 'vehicleSpecialization',
      headerName: 'Specialization',
      width: 130,
      renderCell: (params) => (
        <Chip
          label={params.value ? SPECIALIZATIONS.find((s) => s.value === params.value)?.label || params.value : '-'}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      field: 'allowedVehicleTypes',
      headerName: 'Can Drive',
      width: 220,
      renderCell: (params) => {
        const types = params.row.allowedVehicleTypes || [];
        if (!types.length) return <Typography variant="caption" color="text.secondary">No explicit types</Typography>;
        return (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {types.map((t) => (
              <Chip key={t} label={t} size="small" sx={{ height: 20, fontSize: '0.7rem' }} />
            ))}
          </Box>
        );
      },
    },
    {
      field: 'active',
      headerName: 'Status',
      width: 100,
      renderCell: (params) => (
        <Chip label={params.value ? 'Active' : 'Inactive'} color={params.value ? 'success' : 'default'} size="small" />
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
              color="primary"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenDialog(params.row);
              }}
              disabled={!hasEntitlement('DRIVER_UPDATE')}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                handleDelete(params.row);
              }}
              disabled={!hasEntitlement('DRIVER_DELETE')}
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <PeopleIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0 }}>
              Drivers
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Manage drivers and which vehicles they can operate
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('DRIVER_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add Driver
        </Button>
      </Box>

      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
        <Box sx={{ height: isMobile ? 400 : 600, p: 2 }}>
          <DataGrid
            rows={drivers}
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
          {!drivers.length && !loading && (
            <Box sx={{ p: 2, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No drivers found. Add a driver first.
              </Typography>
            </Box>
          )}
        </Box>
      </Paper>

      {/* Add / Edit Driver Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogTitle>{editingDriver ? 'Edit Driver' : 'Add New Driver'}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <TextField {...field} label="Name" fullWidth error={!!errors.name} helperText={errors.name?.message} />
              )}
            />

            <Box sx={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 2 }}>
              <Controller
                name="contactNumber"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Contact Number"
                    fullWidth
                    error={!!errors.contactNumber}
                    helperText={errors.contactNumber?.message}
                    inputProps={{ maxLength: 10 }}
                    onChange={(e) => field.onChange(e.target.value.replace(/[^0-9]/g, ''))}
                  />
                )}
              />
              <Controller
                name="licenseNumber"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="License Number"
                    fullWidth
                    error={!!errors.licenseNumber}
                    helperText={errors.licenseNumber?.message}
                  />
                )}
              />
            </Box>

            <Controller
              name="vehicleSpecialization"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth error={!!errors.vehicleSpecialization}>
                  <InputLabel>Primary Specialization</InputLabel>
                  <Select {...field} label="Primary Specialization">
                    {SPECIALIZATIONS.map((s) => (
                      <MenuItem key={s.value} value={s.value}>
                        {s.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            />

            <Controller
              name="allowedVehicleTypes"
              control={control}
              render={({ field: { value, onChange } }) => (
                <Autocomplete
                  multiple
                  options={VEHICLE_TYPES}
                  value={value || []}
                  onChange={(e, newValue) => onChange(newValue)}
                  getOptionLabel={(option) => option}
                  renderOption={(props, option) => {
                    const { key, ...rest } = props;
                    return (
                      <li key={option} {...rest} style={{ ...props.style, display: 'flex' }}>
                        <Checkbox checked={option !== 'autoWidth'} sx={{ p: 0.5 }} />
                        <Typography variant="body2">{option}</Typography>
                      </li>
                    );
                  }}
                  renderInput={(params) => <TextField {...params} label="Can Drive Vehicle Types" placeholder="Select types…" />}
                />
              )}
            />
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button variant="contained" type="submit" loading={loading}>
              {editingDriver ? 'Update' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => { setDeleteDialogOpen(false); setDeletingDriver(null); }} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Driver</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Delete driver <strong>{deletingDriver?.name}</strong> ({deletingDriver?.driverCode})? This will fail
            automatically if dispatches still reference this driver.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => { setDeleteDialogOpen(false); setDeletingDriver(null); }} color="inherit">
            Cancel
          </Button>
          <Button onClick={confirmDelete} color="error" variant="contained" loading={loading}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default DriversPage;
