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
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Search as SearchIcon,
  People as PeopleIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { employeeApi } from '../services/api';

const employeeSchema = yup.object({
  employeeCode: yup.string().max(50).notRequired(),
  firstName: yup.string().required('First name is required').max(100),
  lastName: yup.string().required('Last name is required').max(100),
  mobile: yup
    .string()
    .required('Mobile number is required')
    .matches(/^[0-9+ -]{7,20}$/, 'Invalid mobile number format'),
  email: yup
    .string()
    .transform((val) => (val === '' ? undefined : val))
    .email('Invalid email format')
    .max(150)
    .notRequired(),
  address: yup.string(),
  designation: yup.string().required('Designation is required').max(100),
  employmentType: yup.string().required('Employment type is required'),
  monthlySalary: yup
    .number()
    .transform((val) => (isNaN(val) ? 0 : val))
    .min(0, 'Monthly salary must be non-negative'),
  dailyWage: yup
    .number()
    .transform((val) => (isNaN(val) ? 0 : val))
    .min(0, 'Daily wage must be non-negative'),
  joiningDate: yup.string().required('Joining date is required'),
});

const DESIGNATIONS = ['Managing Director', 'Manager', 'Executive', 'Supervisor', 'Operator', 'Technician', 'Admin', 'Worker'];
const EMPLOYMENT_TYPES = [
  { label: 'Permanent', value: 'PERMANENT' },
  { label: 'Contract', value: 'CONTRACT' },
  { label: 'Piece Rate Worker', value: 'PIECE_RATE' },
  { label: 'Daily Wage Worker', value: 'DAILY_WAGE' },
];

export const EmployeesPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasEntitlement } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [employees, setEmployees] = useState([]);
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
    resolver: yupResolver(employeeSchema),
    defaultValues: {
      employeeCode: '',
      firstName: '',
      lastName: '',
      mobile: '',
      email: '',
      address: '',
      designation: '',
      employmentType: 'PERMANENT',
      monthlySalary: 0,
      dailyWage: 0,
      joiningDate: new Date().toISOString().split('T')[0],
    },
  });

  const loadEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const response = await employeeApi.getAll(paginationModel.page, paginationModel.pageSize, searchText);
      const data = response.data.data;
      setEmployees(data.content || []);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to load employees', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel, searchText, enqueueSnackbar]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      if (editingId) {
        const updateData = {
          firstName: data.firstName,
          lastName: data.lastName,
          mobile: data.mobile,
          email: data.email || null,
          address: data.address || null,
          joiningDate: data.joiningDate,
          designation: data.designation,
          employmentType: data.employmentType,
          dailyWage: data.dailyWage || 0,
          monthlySalary: data.monthlySalary || 0,
        };
        await employeeApi.update(editingId, updateData);
        enqueueSnackbar('Employee updated successfully', { variant: 'success' });
      } else {
        const createData = {
          employeeCode: data.employeeCode,
          firstName: data.firstName,
          lastName: data.lastName,
          mobile: data.mobile,
          email: data.email || null,
          address: data.address || null,
          joiningDate: data.joiningDate,
          designation: data.designation,
          employmentType: data.employmentType,
          dailyWage: data.dailyWage || 0,
          monthlySalary: data.monthlySalary || 0,
        };
        await employeeApi.create(createData);
        enqueueSnackbar('Employee created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
      await loadEmployees();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save employee', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (employee = null) => {
    if (employee) {
      setEditingId(employee.id);
      reset({
        employeeCode: employee.employeeCode || '',
        firstName: employee.firstName || '',
        lastName: employee.lastName || '',
        mobile: employee.mobile || '',
        email: employee.email || '',
        address: employee.address || '',
        designation: employee.designation || '',
        employmentType: employee.employmentType || 'PERMANENT',
        monthlySalary: employee.monthlySalary || 0,
        dailyWage: employee.dailyWage || 0,
        joiningDate: employee.joiningDate || new Date().toISOString().split('T')[0],
      });
    } else {
      // Leave employeeCode empty — backend auto-generates it
      reset({
        employeeCode: '',
        firstName: '',
        lastName: '',
        mobile: '',
        email: '',
        address: '',
        designation: '',
        employmentType: 'PERMANENT',
        monthlySalary: 0,
        dailyWage: 0,
        joiningDate: new Date().toISOString().split('T')[0],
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
        await employeeApi.deactivate(id);
        enqueueSnackbar('Employee deactivated', { variant: 'success' });
      } else {
        await employeeApi.activate(id);
        enqueueSnackbar('Employee activated', { variant: 'success' });
      }
      await loadEmployees();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to update status', { variant: 'error' });
    }
  };

  const columns = [
    { field: 'employeeCode', headerName: 'Code', width: 130 },
    {
      field: 'fullName',
      headerName: 'Name',
      width: 180,
      valueGetter: (params) => params.row.fullName || `${params.row.firstName || ''} ${params.row.lastName || ''}`,
    },
    { field: 'mobile', headerName: 'Mobile', width: 130 },
    { field: 'designation', headerName: 'Designation', width: 150 },
    { field: 'employmentType', headerName: 'Type', width: 130 },
    {
      field: 'monthlySalary',
      headerName: 'Monthly Salary',
      width: 140,
      renderCell: (params) => (params.value ? `₹${params.value.toLocaleString()}` : '-'),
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
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="Edit">
            <IconButton
              size="small"
              color="primary"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('EMPLOYEE_UPDATE')}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              color="error"
              onClick={() => handleOpenDialog(params.row)}
              disabled={!hasEntitlement('EMPLOYEE_DELETE')}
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <PeopleIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0 }}>
              Employees
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Manage staff members, roles, and employment details
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={!hasEntitlement('EMPLOYEE_CREATE')}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add Employee
        </Button>
      </Box>

      {/* Search Bar */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <TextField
          fullWidth
          placeholder="Search employees by name, code, or mobile..."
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
            rows={employees}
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

      {/* Employee Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingId ? 'Edit Employee' : 'Add New Employee'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="firstName"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="First Name"
                    fullWidth
                    error={!!errors.firstName}
                    helperText={errors.firstName?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="lastName"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Last Name"
                    fullWidth
                    error={!!errors.lastName}
                    helperText={errors.lastName?.message}
                  />
                )}
              />
            </Grid>
          </Grid>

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
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Email"
                    type="email"
                    fullWidth
                    error={!!errors.email}
                    helperText={errors.email?.message}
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
                name="designation"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth error={!!errors.designation}>
                    <InputLabel>Designation</InputLabel>
                    <Select {...field} label="Designation">
                      {DESIGNATIONS.map((des) => (
                        <MenuItem key={des} value={des}>
                          {des}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="employmentType"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth error={!!errors.employmentType}>
                    <InputLabel>Employment Type</InputLabel>
                    <Select {...field} label="Employment Type">
                      {EMPLOYMENT_TYPES.map((type) => (
                        <MenuItem key={type.value} value={type.value}>
                          {type.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="monthlySalary"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Monthly Salary"
                    type="number"
                    fullWidth
                    error={!!errors.monthlySalary}
                    helperText={errors.monthlySalary?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="dailyWage"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Daily Wage"
                    type="number"
                    fullWidth
                    error={!!errors.dailyWage}
                    helperText={errors.dailyWage?.message}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Controller
            name="joiningDate"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Joining Date"
                type="date"
                fullWidth
                InputLabelProps={{ shrink: true }}
                error={!!errors.joiningDate}
                helperText={errors.joiningDate?.message}
              />
            )}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmit(onSubmit)}
            loading={loading}
          >
            {editingId ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default EmployeesPage;
