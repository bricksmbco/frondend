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
  MenuItem,
  FormControl,
  InputLabel,
  Select,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Search as SearchIcon,
  Cancel as CancelIcon,
  PictureAsPdf as PdfIcon,
  FileDownload as DownloadIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { expenseApi } from '../services/api';

const expenseSchema = yup.object({
  expenseDate: yup.mixed().required('Expense date is required'),
  category: yup.string().required('Category is required'),
  amount: yup.number()
    .transform((value, originalValue) => (originalValue === '' || isNaN(originalValue) ? null : value))
    .required('Amount is required')
    .min(0.01, 'Amount must be greater than 0'),
  supplierId: yup.mixed().nullable(),
  employeeId: yup.mixed().nullable(),
  batchId: yup.mixed().nullable(),
  description: yup.string().nullable(),
  paymentMode: yup.string().nullable(),
  referenceNumber: yup.string().nullable(),
  remarks: yup.string().nullable(),
});

export const ExpensesPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { enqueueSnackbar } = useSnackbar();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [category, setCategory] = useState('');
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
    resolver: yupResolver(expenseSchema),
    defaultValues: {
      expenseDate: new Date().toISOString().split('T')[0],
      category: '',
      amount: '',
      supplierId: '',
      employeeId: '',
      batchId: '',
      description: '',
      paymentMode: 'CASH',
      referenceNumber: '',
      remarks: '',
    },
  });

  // Load expenses
  const loadExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const response = await expenseApi.getAll(
        paginationModel.page,
        paginationModel.pageSize,
        searchText,
        dateRange.start,
        dateRange.end,
        category
      );
      const data = response.data.data;
      setExpenses(data.content || []);
      setTotalRows(data.totalElements || 0);
    } catch (error) {
      enqueueSnackbar('Failed to load expenses', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, searchText, dateRange, category, enqueueSnackbar]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const payload = {
        ...data,
        expenseDate: data.expenseDate ? data.expenseDate.split('T')[0] : data.expenseDate,
        supplierId: data.supplierId ? Number(data.supplierId) : null,
        employeeId: data.employeeId ? Number(data.employeeId) : null,
        batchId: data.batchId ? Number(data.batchId) : null,
      };
      await expenseApi.create(payload);
      enqueueSnackbar('Expense created successfully', { variant: 'success' });
      setOpenDialog(false);
      reset();
      // Refresh expenses after create
      const response = await expenseApi.getAll(
        paginationModel.page,
        paginationModel.pageSize,
        searchText,
        dateRange.start,
        dateRange.end,
        category
      );
      setExpenses(response.data.data.content);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save expense', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    reset();
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleDelete = (id) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    try {
      await expenseApi.cancel(deletingId);
      enqueueSnackbar('Expense cancelled successfully', { variant: 'success' });
      const response = await expenseApi.getAll(
        paginationModel.page,
        paginationModel.pageSize,
        searchText,
        dateRange.start,
        dateRange.end,
        category
      );
      setExpenses(response.data.data.content);
      setDeleteDialogOpen(false);
      setDeletingId(null);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to cancel expense', { variant: 'error' });
    }
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const columns = [
    { field: 'expenseNumber', headerName: 'Expense No.', width: 130 },
    { field: 'expenseDate', headerName: 'Date', width: 100, valueFormatter: (params) => params?.value?.split('T')[0] },
    { field: 'category', headerName: 'Category', width: 120 },
    { field: 'amount', headerName: 'Amount (₹)', width: 110, valueFormatter: (params) => `₹${Number(params?.value)?.toLocaleString()}` },
    { field: 'supplierId', headerName: 'Supplier ID', width: 100 },
    { field: 'employeeId', headerName: 'Worker ID', width: 100 },
    { field: 'batchId', headerName: 'Batch ID', width: 90 },
    { field: 'paymentMode', headerName: 'Payment', width: 100 },
    {
      field: 'status',
      headerName: 'Status',
      width: 100,
      renderCell: (params) => (
        <Chip
          label={params.value}
          color={params.value === 'ACTIVE' ? 'success' : 'error'}
          size="small"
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
          <Tooltip title="Cancel">
            <IconButton size="small" onClick={() => handleDelete(params.id)} color="error">
              <CancelIcon fontSize="small" />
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
            Expenses
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Track and manage all business expenses
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setOpenDialog(true)}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add Expense
        </Button>
      </Box>

      {/* Filters */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              fullWidth
              placeholder="Search by number..."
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
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <TextField
              fullWidth
              label="Start Date"
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
              InputLabelProps={{ shrink: true }}
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <TextField
              fullWidth
              label="End Date"
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
              InputLabelProps={{ shrink: true }}
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Category</InputLabel>
              <Select
                value={category}
                label="Category"
                onChange={(e) => setCategory(e.target.value)}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="COAL">Coal</MenuItem>
                <MenuItem value="SOIL">Soil</MenuItem>
                <MenuItem value="TRACTOR">Tractor</MenuItem>
                <MenuItem value="JCB">JCB</MenuItem>
                <MenuItem value="LABOUR">Labour</MenuItem>
                <MenuItem value="ELECTRICITY">Electricity</MenuItem>
                <MenuItem value="DIESEL">Diesel</MenuItem>
                <MenuItem value="PETROL">Petrol</MenuItem>
                <MenuItem value="LAND_RENT">Land Rent</MenuItem>
                <MenuItem value="CHIMNEY_RENT">Chimney Rent</MenuItem>
                <MenuItem value="VEHICLE">Vehicle</MenuItem>
                <MenuItem value="FOOD">Food</MenuItem>
                <MenuItem value="REPAIR">Repair</MenuItem>
                <MenuItem value="MAINTENANCE">Maintenance</MenuItem>
                <MenuItem value="OTHER">Other</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Tooltip title="Export PDF">
                <IconButton size="small">
                  <PdfIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title="Export Excel">
                <IconButton size="small">
                  <DownloadIcon />
                </IconButton>
              </Tooltip>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* DataGrid */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        <Box sx={{ height: isMobile ? 400 : 500, px: 2, pb: 2, pt: 2 }}>
          <DataGrid
            rows={expenses}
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

      {/* Add Expense Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>Add New Expense</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller name="expenseDate" control={control} render={({ field }) => (
            <TextField {...field} label="Expense Date" type="date" fullWidth InputLabelProps={{ shrink: true }}
              error={!!errors.expenseDate} helperText={errors.expenseDate?.message} />
          )} />

          <Controller name="category" control={control} render={({ field }) => (
            <FormControl fullWidth error={!!errors.category}>
              <InputLabel>Category</InputLabel>
              <Select {...field} label="Category">
                <MenuItem value="COAL">Coal</MenuItem>
                <MenuItem value="SOIL">Soil</MenuItem>
                <MenuItem value="TRACTOR">Tractor</MenuItem>
                <MenuItem value="JCB">JCB</MenuItem>
                <MenuItem value="LABOUR">Labour</MenuItem>
                <MenuItem value="ELECTRICITY">Electricity</MenuItem>
                <MenuItem value="DIESEL">Diesel</MenuItem>
                <MenuItem value="PETROL">Petrol</MenuItem>
                <MenuItem value="LAND_RENT">Land Rent</MenuItem>
                <MenuItem value="CHIMNEY_RENT">Chimney Rent</MenuItem>
                <MenuItem value="VEHICLE">Vehicle</MenuItem>
                <MenuItem value="FOOD">Food</MenuItem>
                <MenuItem value="REPAIR">Repair</MenuItem>
                <MenuItem value="MAINTENANCE">Maintenance</MenuItem>
                <MenuItem value="OTHER">Other</MenuItem>
              </Select>
              {errors.category && <Typography variant="caption" color="error">{errors.category.message}</Typography>}
            </FormControl>
          )} />

          <Controller name="amount" control={control} render={({ field }) => (
            <TextField {...field} label="Amount (₹)" type="number" fullWidth
              error={!!errors.amount} helperText={errors.amount?.message}
              inputProps={{ type: 'number', step: '0.01' }} />
          )} />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller name="supplierId" control={control} render={({ field }) => (
                <TextField {...field} label="Supplier ID" type="number" fullWidth
                  error={!!errors.supplierId} helperText={errors.supplierId?.message}
                  inputProps={{ type: 'number' }} />
              )} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller name="employeeId" control={control} render={({ field }) => (
                <TextField {...field} label="Worker ID" type="number" fullWidth
                  error={!!errors.employeeId} helperText={errors.employeeId?.message}
                  inputProps={{ type: 'number' }} />
              )} />
            </Grid>
          </Grid>

          <Controller name="batchId" control={control} render={({ field }) => (
            <TextField {...field} label="Production Batch ID" type="number" fullWidth
              error={!!errors.batchId} helperText={errors.batchId?.message}
              inputProps={{ type: 'number' }} />
          )} />

          <Controller name="paymentMode" control={control} render={({ field }) => (
            <FormControl fullWidth>
              <InputLabel>Payment Mode</InputLabel>
              <Select {...field} label="Payment Mode">
                <MenuItem value="CASH">Cash</MenuItem>
                <MenuItem value="UPI">UPI</MenuItem>
                <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
                <MenuItem value="CHEQUE">Cheque</MenuItem>
                <MenuItem value="OTHER">Other</MenuItem>
              </Select>
            </FormControl>
          )} />

          <Controller name="description" control={control} render={({ field }) => (
            <TextField {...field} label="Description" multiline rows={2} fullWidth />
          )} />

          <Controller name="remarks" control={control} render={({ field }) => (
            <TextField {...field} label="Remarks" multiline rows={2} fullWidth />
          )} />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={loading}>
            Create Expense
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={cancelDelete} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Cancel Expense</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Are you sure you want to cancel this expense? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={cancelDelete} color="inherit">Cancel</Button>
          <Button onClick={confirmDelete} color="error" variant="contained">Cancel</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ExpensesPage;
