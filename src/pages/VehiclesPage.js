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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  LinearProgress,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Delete as DeleteSmallIcon,
  DirectionsCar as VehicleIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { vehicleApi } from '../services/api';

const VEHICLE_TYPES = [
  { label: 'Tractor', value: 'TRACTOR' },
  { label: 'Truck', value: 'TRUCK' },
  { label: 'Tempo', value: 'TEMPO' },
  { label: 'JCB', value: 'JCB' },
  { label: 'Mini Tractor', value: 'MINI_TRACTOR' },
  { label: 'Bulldozer', value: 'BULLDOZER' },
  { label: 'Excavator', value: 'EXCAVATOR' },
  { label: 'Other', value: 'OTHER' },
];

const FUEL_TYPES = [
  { label: 'Diesel', value: 'DIESEL' },
  { label: 'Petrol', value: 'PETROL' },
  { label: 'CNG', value: 'CNG' },
  { label: 'Electric', value: 'ELECTRIC' },
  { label: 'Other', value: 'OTHER' },
];

const EXPENSE_TYPES = [
  { label: 'Fuel', value: 'FUEL' },
  { label: 'Maintenance', value: 'MAINTENANCE' },
  { label: 'Repair', value: 'REPAIR' },
  { label: 'Insurance', value: 'INSURANCE' },
  { label: 'Other', value: 'OTHER' },
];

const vehicleSchema = yup.object({
  vehicleNumber: yup.string().required('Vehicle number is required').max(50),
  vehicleType: yup.string().required('Vehicle type is required'),
  ownerName: yup.string().max(100).notRequired(),
  driverName: yup.string().max(100).notRequired(),
  fuelType: yup.string().notRequired(),
  capacityTrolleys: yup.number().min(0).nullable(),
});

const expenseSchema = yup.object({
  expenseDate: yup.date().required('Expense date is required'),
  expenseType: yup.string().required('Expense type is required'),
  amount: yup.number().min(0.01, 'Amount must be positive').required('Amount is required'),
  quantity: yup.number().min(0).nullable(),
  unit: yup.string().max(20).notRequired(),
  remarks: yup.string().max(500).notRequired(),
});

export const VehiclesPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingVehicle, setDeletingVehicle] = useState(null);

  const [tabValue, setTabValue] = useState(0);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [expensePagination, setExpensePagination] = useState({ pageSize: 10, page: 0 });
  const [expenseLoading, setExpenseLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(vehicleSchema),
    defaultValues: {
      vehicleNumber: '',
      vehicleType: 'TRUCK',
      ownerName: '',
      driverName: '',
      fuelType: '',
      capacityTrolleys: null,
    },
  });

  const {
    control: expenseControl,
    handleSubmit: handleExpenseSubmit,
    formState: { errors: expenseErrors },
    reset: resetExpense,
  } = useForm({
    resolver: yupResolver(expenseSchema),
    defaultValues: {
      expenseDate: new Date().toISOString().split('T')[0],
      expenseType: 'FUEL',
      amount: null,
      quantity: null,
      unit: '',
      remarks: '',
    },
  });

  const loadVehicles = useCallback(async () => {
    try {
      setLoading(true);
      const response = await vehicleApi.getAll(paginationModel.page, paginationModel.pageSize);
      setVehicles(response.data.data.content || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load vehicles', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel, enqueueSnackbar]);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const loadExpenses = useCallback(async () => {
    if (!selectedVehicle?.id) return;
    try {
      setExpenseLoading(true);
      const [expenseResponse, summaryResponse] = await Promise.all([
        vehicleApi.getExpenses(selectedVehicle.id, expensePagination.page, expensePagination.pageSize),
        vehicleApi.getExpenseSummary(selectedVehicle.id),
      ]);
      setExpenses(expenseResponse.data.data.content || []);
      setSummary(summaryResponse.data.data);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load expenses', { variant: 'error' });
    } finally {
      setExpenseLoading(false);
    }
  }, [selectedVehicle, expensePagination, enqueueSnackbar]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleRowClick = (params) => {
    setSelectedVehicle(params.row);
    setTabValue(1);
    setExpensePagination((prev) => ({ ...prev, page: 0 }));
  };

  // ================= Vehicle create / update =================

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const payload = {
        vehicleNumber: data.vehicleNumber,
        vehicleType: data.vehicleType,
        ownerName: data.ownerName || null,
        driverName: data.driverName || null,
        fuelType: data.fuelType || null,
        capacityTrolleys: data.capacityTrolleys || null,
        active: editingVehicle ? editingVehicle.active : true,
      };
      if (editingVehicle) {
        await vehicleApi.update(editingVehicle.id, payload);
        enqueueSnackbar('Vehicle updated successfully', { variant: 'success' });
      } else {
        await vehicleApi.create(payload);
        enqueueSnackbar('Vehicle created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingVehicle(null);
      await loadVehicles();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save vehicle', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (vehicle = null) => {
    if (vehicle) {
      setEditingVehicle(vehicle);
      reset({
        vehicleNumber: vehicle.vehicleNumber || '',
        vehicleType: vehicle.vehicleType || 'TRUCK',
        ownerName: vehicle.ownerName || '',
        driverName: vehicle.driverName || '',
        fuelType: vehicle.fuelType || '',
        capacityTrolleys: vehicle.capacityTrolleys,
      });
    } else {
      setEditingVehicle(null);
      reset({
        vehicleNumber: '',
        vehicleType: 'TRUCK',
        ownerName: '',
        driverName: '',
        fuelType: '',
        capacityTrolleys: null,
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingVehicle(null);
  };

  const handleDelete = (vehicle) => {
    setDeletingVehicle(vehicle);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    try {
      setLoading(true);
      await vehicleApi.delete(deletingVehicle.id);
      enqueueSnackbar('Vehicle deleted successfully', { variant: 'success' });
      setDeleteDialogOpen(false);
      setDeletingVehicle(null);
      await loadVehicles();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete vehicle', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // ================= Expense create =================

  const onExpenseSubmit = async (data) => {
    if (!selectedVehicle?.id) return;
    try {
      setExpenseLoading(true);
      await vehicleApi.createExpense(selectedVehicle.id, {
        expenseDate: data.expenseDate,
        expenseType: data.expenseType,
        amount: parseFloat(data.amount),
        quantity: data.quantity ? parseFloat(data.quantity) : null,
        unit: data.unit || null,
        remarks: data.remarks || null,
      });
      enqueueSnackbar('Expense recorded successfully', { variant: 'success' });
      setExpenseDialogOpen(false);
      resetExpense();
      await loadExpenses();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to record expense', { variant: 'error' });
    } finally {
      setExpenseLoading(false);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    try {
      await vehicleApi.deleteExpense(expenseId);
      enqueueSnackbar('Expense deleted', { variant: 'success' });
      await loadExpenses();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete expense', { variant: 'error' });
    }
  };

  const vehicleColumns = [
    { field: 'vehicleNumber', headerName: 'Number', width: 150 },
    {
      field: 'vehicleType',
      headerName: 'Type',
      width: 120,
      renderCell: (params) => (
        <Chip
          label={VEHICLE_TYPES.find((t) => t.value === params.value)?.label || params.value}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      field: 'ownerName',
      headerName: 'Owner',
      width: 140,
      renderCell: (params) => params.row.ownerName || '-',
    },
    {
      field: 'driverName',
      headerName: 'Driver',
      width: 140,
      renderCell: (params) => params.row.driverName || '-',
    },
    {
      field: 'fuelType',
      headerName: 'Fuel',
      width: 100,
      renderCell: (params) =>
        params.row.fuelType ? FUEL_TYPES.find((f) => f.value === params.row.fuelType)?.label || params.row.fuelType : '-',
    },
    {
      field: 'capacityTrolleys',
      headerName: 'Capacity',
      width: 110,
      renderCell: (params) => (params.row.capacityTrolleys != null ? `${params.row.capacityTrolleys} trolleys` : '-'),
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
              onClick={(e) => {
                e.stopPropagation();
                handleOpenDialog(params.row);
              }}
              disabled={!hasEntitlement('VEHICLE_UPDATE')}
              color="primary"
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
              disabled={!hasEntitlement('VEHICLE_DELETE')}
              color="error"
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  const expenseColumns = [
    { field: 'id', headerName: 'ID', width: 60 },
    { field: 'expenseDate', headerName: 'Date', width: 120 },
    {
      field: 'expenseType',
      headerName: 'Type',
      width: 130,
      renderCell: (params) => (
        <Chip
          label={EXPENSE_TYPES.find((t) => t.value === params.value)?.label || params.value}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      field: 'amount',
      headerName: 'Amount',
      width: 120,
      renderCell: (params) => `₹${Number(params.value).toLocaleString()}`,
    },
    {
      field: 'quantity',
      headerName: 'Qty',
      width: 90,
      renderCell: (params) => {
        const row = params.row;
        return row.quantity != null ? `${row.quantity} ${row.unit || ''}`.trim() : '-';
      },
    },
    {
      field: 'remarks',
      headerName: 'Remarks',
      flex: 1,
      minWidth: 140,
      renderCell: (params) => params.row.remarks || '-',
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 80,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title="Delete">
          <IconButton
            size="small"
            color="error"
            onClick={() => handleDeleteExpense(params.id)}
            disabled={!hasEntitlement('VEHICLE_EXPENSE_DELETE')}
          >
            <DeleteSmallIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <VehicleIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
              Vehicles
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
              Register vehicles and track fuel, maintenance and other expenses
            </Typography>
          </Box>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('VEHICLE_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add Vehicle
        </Button>
      </Box>

      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tab label="Vehicle List" />
          <Tab label="Expenses" />
        </Tabs>

        {tabValue === 0 && (
          <Box sx={{ height: isMobile ? 400 : 600, px: 2, pb: 2, pt: 2 }}>
            <DataGrid
              rows={vehicles}
              columns={vehicleColumns}
              paginationModel={paginationModel}
              onPaginationModelChange={setPaginationModel}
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
              }}
            />
            {!vehicles.length && !loading && (
              <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  No vehicles found. Add a vehicle first.
                </Typography>
              </Box>
            )}
          </Box>
        )}

        {tabValue === 1 && (
          <Box sx={{ p: 2 }}>
            {!selectedVehicle && (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant="body1" color="text.secondary" gutterBottom>
                  Select a vehicle to view expenses
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Click on any vehicle row in the Vehicle List tab
                </Typography>
              </Box>
            )}

            {selectedVehicle && (
              <>
                {/* Summary chips */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2, alignItems: 'center' }}>
                  <Chip
                    label={`${selectedVehicle.vehicleNumber} — Total spend: ₹${(summary?.totalAmount || 0).toLocaleString()}`}
                    sx={{ bgcolor: theme.palette.secondary.main, color: '#fff', fontWeight: 600, fontSize: '0.85rem' }}
                  />
                  {summary &&
                    Object.entries(summary.byType || {})
                      .filter(([, amount]) => amount > 0)
                      .map(([type, amount]) => (
                        <Chip
                          key={type}
                          label={`${EXPENSE_TYPES.find((t) => t.value === type)?.label || type}: ₹${Number(amount).toLocaleString()}`}
                          variant="outlined"
                          sx={{ fontSize: '0.8rem' }}
                        />
                      ))}
                  <Box sx={{ flexGrow: 1 }} />
                  <Button
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={() => setExpenseDialogOpen(true)}
                    disabled={!hasEntitlement('VEHICLE_EXPENSE_CREATE')}
                  >
                    Record Expense
                  </Button>
                </Box>

                <TableContainer>
                  <Table size={isMobile ? 'small' : 'medium'}>
                    <TableHead>
                      <TableRow>
                        {expenseColumns.map((col) => (
                          <TableCell key={col.field} sx={{ fontWeight: 600, bgcolor: 'grey.50' }}>
                            {col.headerName}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {expenses.map((expense) => (
                        <TableRow key={expense.id} hover>
                          {expenseColumns.map((col) => (
                            <TableCell key={col.field}>
                              {col.renderCell
                                ? col.renderCell({ value: expense[col.field], row: expense, id: expense.id })
                                : expense[col.field] ?? '-'}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                      {!expenses.length && !expenseLoading && (
                        <TableRow>
                          <TableCell colSpan={expenseColumns.length} sx={{ textAlign: 'center', py: 4 }}>
                            <Typography variant="body2" color="text.secondary">
                              No expenses recorded for this vehicle yet.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
                {expenseLoading && <LinearProgress sx={{ mb: 2 }} />}
              </>
            )}
          </Box>
        )}
      </Paper>

      {/* Vehicle add / edit dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogTitle>{editingVehicle ? 'Edit Vehicle' : 'Add New Vehicle'}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <Controller
              name="vehicleNumber"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Vehicle Number"
                  fullWidth
                  error={!!errors.vehicleNumber}
                  helperText={errors.vehicleNumber?.message}
                />
              )}
            />

            <Controller
              name="vehicleType"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth error={!!errors.vehicleType}>
                  <InputLabel>Vehicle Type</InputLabel>
                  <Select {...field} label="Vehicle Type">
                    {VEHICLE_TYPES.map((t) => (
                      <MenuItem key={t.value} value={t.value}>
                        {t.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            />

            <Box sx={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 2 }}>
              <Controller
                name="ownerName"
                control={control}
                render={({ field }) => (
                  <TextField {...field} label="Owner Name" fullWidth error={!!errors.ownerName} helperText={errors.ownerName?.message} />
                )}
              />
              <Controller
                name="driverName"
                control={control}
                render={({ field }) => (
                  <TextField {...field} label="Driver Name" fullWidth error={!!errors.driverName} helperText={errors.driverName?.message} />
                )}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 2 }}>
              <Controller
                name="fuelType"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth>
                    <InputLabel>Fuel Type</InputLabel>
                    <Select {...field} label="Fuel Type">
                      <MenuItem value="">None</MenuItem>
                      {FUEL_TYPES.map((f) => (
                        <MenuItem key={f.value} value={f.value}>
                          {f.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
              <Controller
                name="capacityTrolleys"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Capacity (trolleys)"
                    type="number"
                    fullWidth
                    inputProps={{ min: 0 }}
                    onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value, 10) : null)}
                  />
                )}
              />
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button variant="contained" type="submit" loading={loading}>
              {editingVehicle ? 'Update' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Expense record dialog */}
      <Dialog open={expenseDialogOpen} onClose={() => setExpenseDialogOpen(false)} maxWidth="xs" fullWidth fullScreen={isMobile}>
        <form onSubmit={handleExpenseSubmit(onExpenseSubmit)}>
          <DialogTitle>Record Expense — {selectedVehicle?.vehicleNumber}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <Controller
              name="expenseDate"
              control={expenseControl}
              render={({ field }) => (
                <TextField
                  {...field}
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  error={!!expenseErrors.expenseDate}
                  helperText={expenseErrors.expenseDate?.message}
                />
              )}
            />
            <Controller
              name="expenseType"
              control={expenseControl}
              render={({ field }) => (
                <FormControl fullWidth error={!!expenseErrors.expenseType}>
                  <InputLabel>Expense Type</InputLabel>
                  <Select {...field} label="Expense Type">
                    {EXPENSE_TYPES.map((t) => (
                      <MenuItem key={t.value} value={t.value}>
                        {t.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            />
            <Controller
              name="amount"
              control={expenseControl}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Amount (₹)"
                  type="number"
                  fullWidth
                  inputProps={{ step: '0.01', min: '0.01' }}
                  error={!!expenseErrors.amount}
                  helperText={expenseErrors.amount?.message}
                />
              )}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <Controller
                name="quantity"
                control={expenseControl}
                render={({ field }) => (
                  <TextField {...field} label="Quantity" type="number" fullWidth inputProps={{ step: '0.01', min: '0' }} />
                )}
              />
              <Controller
                name="unit"
                control={expenseControl}
                render={({ field }) => <TextField {...field} label="Unit (e.g. litres)" fullWidth />}
              />
            </Box>
            <Controller
              name="remarks"
              control={expenseControl}
              render={({ field }) => <TextField {...field} label="Remarks" fullWidth multiline minRows={2} />}
            />
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setExpenseDialogOpen(false)}>Cancel</Button>
            <Button variant="contained" type="submit" loading={expenseLoading}>
              Record
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Vehicle delete dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => { setDeleteDialogOpen(false); setDeletingVehicle(null); }} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Vehicle</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Delete vehicle <strong>{deletingVehicle?.vehicleNumber}</strong>? This will fail automatically
            if dispatches still reference this vehicle.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => { setDeleteDialogOpen(false); setDeletingVehicle(null); }} color="inherit">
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

export default VehiclesPage;
