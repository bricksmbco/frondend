import React, { useState, useEffect } from 'react';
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
  InputAdornment,
  FormControl,
  InputLabel,
  Select,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  AttachMoney as MoneyIcon,
  Refresh as RefreshIcon,
  Cancel as CancelIcon,
  Edit as EditIcon,
  Payments as PaymentIcon,
  TrendingUp as TrendingUpIcon,
  AccountBalance as AccountBalanceIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { capitalApi } from '../services/capitalApi';

const INVESTMENT_TYPES = ['SHARE', 'LOAN', 'PARTNERSHIP', 'OTHER'];
const PAYMENT_MODES = ['CASH', 'CHEQUE', 'BANK_TRANSFER', 'UPI', 'OTHER'];

const getTypeLabel = (type) => {
  const labels = {
    'SHARE': 'Share',
    'LOAN': 'Loan',
    'PARTNERSHIP': 'Partnership',
    'OTHER': 'Other',
  };
  return labels[type] || type;
};

const getModeLabel = (mode) => {
  const labels = {
    'CASH': 'Cash',
    'CHEQUE': 'Cheque',
    'BANK_TRANSFER': 'Bank Transfer',
    'UPI': 'UPI',
    'OTHER': 'Other',
  };
  return labels[mode] || mode;
};

const getStatusColor = (status) => {
  switch (status) {
    case 'COMPLETED': return 'success';
    case 'ACTIVE': return 'primary';
    case 'CANCELLED': return 'error';
    default: return 'default';
  }
};

export const CapitalPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { enqueueSnackbar } = useSnackbar();
  const [investments, setInvestments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedInvestment, setSelectedInvestment] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [summary, setSummary] = useState({ totalAmount: 0, investedAmount: 0, remainingAmount: 0 });
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [openPaymentDialog, setOpenPaymentDialog] = useState(false);

  const summarySchema = yup.object({
    amount: yup.number().min(0.01, 'Amount must be greater than 0').required('Amount is required'),
    paymentMode: yup.string().required('Payment mode is required'),
    referenceNumber: yup.string().max(100),
  });

  const schema = yup.object({
    year: yup.number().required('Year is required'),
    investorName: yup.string().required('Investor name is required'),
    contactMobile: yup.string().max(20),
    investmentType: yup.string().required('Investment type is required'),
    totalAmount: yup.number().min(0.01, 'Total amount must be greater than 0').required('Total amount is required'),
    investedAmount: yup.number().min(0).max(yup.ref('totalAmount'), 'Cannot exceed total amount'),
    investmentDate: yup.date().required('Investment date is required'),
    paymentMode: yup.string(),
    referenceNumber: yup.string().max(100),
    remarks: yup.string().max(500),
  });

  const paymentForm = useForm({
    resolver: yupResolver(summarySchema),
    defaultValues: {
      amount: 0,
      paymentMode: 'BANK_TRANSFER',
      referenceNumber: '',
    },
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      year: new Date().getFullYear(),
      investorName: '',
      contactMobile: '',
      investmentType: 'SHARE',
      totalAmount: 0,
      investedAmount: 0,
      investmentDate: new Date().toISOString().split('T')[0],
      paymentMode: 'CASH',
      referenceNumber: '',
      remarks: '',
    },
  });

  // Load years and investments
  useEffect(() => {
    const loadData = async () => {
      try {
        const yearsRes = await capitalApi.getYears();
        setYears(yearsRes.data.data || []);
      } catch (error) {
        console.error('Failed to load years:', error);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    const loadInvestments = async () => {
      try {
        setLoading(true);
        const response = await capitalApi.getByYear(selectedYear, paginationModel.page, paginationModel.pageSize);
        setInvestments(response.data.data?.content || []);

        const summaryRes = await capitalApi.getYearSummary(selectedYear);
        setSummary(summaryRes.data.data || { totalAmount: 0, investedAmount: 0, remainingAmount: 0 });

        setLoading(false);
      } catch (error) {
        enqueueSnackbar('Failed to load capital investments', { variant: 'error' });
        setLoading(false);
      }
    };
    loadInvestments();
  }, [selectedYear, paginationModel, enqueueSnackbar]);

  const onSubmit = async (data) => {
    try {
      if (editingId) {
        await capitalApi.update(editingId, data);
        enqueueSnackbar('Investment updated successfully', { variant: 'success' });
      } else {
        await capitalApi.create(data);
        enqueueSnackbar('Investment created successfully', { variant: 'success' });
      }
      setOpenDialog(false);
      reset();
      setEditingId(null);
      // Reload
      const response = await capitalApi.getByYear(selectedYear, paginationModel.page, paginationModel.pageSize);
      setInvestments(response.data.data?.content || []);
      const summaryRes = await capitalApi.getYearSummary(selectedYear);
      setSummary(summaryRes.data.data || { totalAmount: 0, investedAmount: 0, remainingAmount: 0 });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to save investment', { variant: 'error' });
    }
  };

  const handleOpenDialog = (investment = null) => {
    if (investment) {
      setEditingId(investment.id);
      reset({
        year: investment.year,
        investorName: investment.investorName,
        contactMobile: investment.contactMobile || '',
        investmentType: investment.investmentType,
        totalAmount: investment.totalAmount,
        investedAmount: investment.investedAmount || 0,
        investmentDate: investment.investmentDate,
        paymentMode: investment.paymentMode || 'CASH',
        referenceNumber: investment.referenceNumber || '',
        remarks: investment.remarks || '',
      });
    } else {
      reset({
        year: selectedYear,
        investorName: '',
        contactMobile: '',
        investmentType: 'SHARE',
        totalAmount: 0,
        investedAmount: 0, // Will be set to totalAmount once user enters amount
        investmentDate: new Date().toISOString().split('T')[0],
        paymentMode: 'CASH',
        referenceNumber: '',
        remarks: '',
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

  const handleRecordPayment = async (data) => {
    try {
      await capitalApi.recordPayment(selectedInvestment.id, data.amount, data.paymentMode, data.referenceNumber);
      enqueueSnackbar('Payment recorded successfully', { variant: 'success' });
      setOpenPaymentDialog(false);

      // Reload investments
      const response = await capitalApi.getByYear(selectedYear, paginationModel.page, paginationModel.pageSize);
      setInvestments(response.data.data?.content || []);
      const summaryRes = await capitalApi.getYearSummary(selectedYear);
      setSummary(summaryRes.data.data || { totalAmount: 0, investedAmount: 0, remainingAmount: 0 });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to record payment', { variant: 'error' });
    }
  };

  const handleCancel = async (id) => {
    try {
      await capitalApi.cancel(id);
      enqueueSnackbar('Investment cancelled', { variant: 'success' });
      const response = await capitalApi.getByYear(selectedYear, paginationModel.page, paginationModel.pageSize);
      setInvestments(response.data.data?.content || []);
      const summaryRes = await capitalApi.getYearSummary(selectedYear);
      setSummary(summaryRes.data.data || { totalAmount: 0, investedAmount: 0, remainingAmount: 0 });
    } catch (error) {
      enqueueSnackbar('Failed to cancel investment', { variant: 'error' });
    }
  };

  const columns = [
    { field: 'investmentNumber', headerName: 'Inv #', width: 130 },
    { field: 'year', headerName: 'Year', width: 80 },
    { field: 'investorName', headerName: 'Investor', width: 180 },
    { field: 'investmentType', headerName: 'Type', width: 100, valueGetter: (params) => getTypeLabel(params.value) },
    {
      field: 'totalAmount',
      headerName: 'Total Amount',
      width: 130,
      renderCell: (params) => `₹${(params.value || 0)?.toLocaleString()}`
    },
    {
      field: 'investedAmount',
      headerName: 'Invested',
      width: 120,
      renderCell: (params) => `₹${(params.value || 0)?.toLocaleString()}`
    },
    {
      field: 'remainingAmount',
      headerName: 'Remaining',
      width: 120,
      renderCell: (params) => `₹${(params.value || 0)?.toLocaleString()}`,
      cellClassName: (params) => params.value > 0 ? 'text-warning' : ''
    },
    { field: 'investmentDate', headerName: 'Date', width: 110 },
    { field: 'paymentMode', headerName: 'Mode', width: 130, valueGetter: (params) => getModeLabel(params.value) },
    { field: 'status', headerName: 'Status', width: 100, renderCell: (params) => <Chip label={params.value} color={getStatusColor(params.value)} size="small" /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 180,
      sortable: false,
      renderCell: (params) => (
        <>
          <Tooltip title="Record Payment">
            <IconButton size="small" onClick={() => { setSelectedInvestment(params.row); setOpenPaymentDialog(true); }} color="primary">
              <PaymentIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit">
            <IconButton size="small" onClick={() => handleOpenDialog(params.row)} color="primary">
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Cancel">
            <IconButton size="small" onClick={() => handleCancel(params.row.id)} color="error">
              <CancelIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </>
      ),
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Page Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <TrendingUpIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0 }}>
              Capital Investments
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Track cash capital investments by year
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          New Investment
        </Button>
      </Box>

      {/* Year Selector & KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={3}>
          <FormControl fullWidth>
            <InputLabel>Financial Year</InputLabel>
            <Controller
              name="year"
              control={control}
              render={({ field }) => (
                <Select {...field} value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} label="Financial Year">
                  {([...years] || []).sort((a, b) => b - a).map((year) => (
                    <MenuItem key={year} value={year}>{year}</MenuItem>
                  ))}
                </Select>
              )}
            />
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.primary.main}`, borderRadius: 2 }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <AccountBalanceIcon sx={{ fontSize: '1.5rem', color: theme.palette.primary.main }} />
                <Typography color="text.secondary" gutterBottom>Total Investment</Typography>
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.primary.main }}>
                ₹{summary.totalAmount?.toLocaleString() || '0'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.success.main}`, borderRadius: 2 }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <TrendingUpIcon sx={{ fontSize: '1.5rem', color: theme.palette.success.main }} />
                <Typography color="text.secondary" gutterBottom>Invested Amount</Typography>
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.success.main }}>
                ₹{summary.investedAmount?.toLocaleString() || '0'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ border: `2px solid ${theme.palette.warning.main}`, borderRadius: 2 }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <TrendingUpIcon sx={{ fontSize: '1.5rem', color: theme.palette.warning.main, transform: 'scaleY(-1)' }} />
                <Typography color="text.secondary" gutterBottom>Remaining</Typography>
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.warning.main }}>
                ₹{summary.remainingAmount?.toLocaleString() || '0'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Data Grid */}
      <Paper sx={{ height: isMobile ? 400 : 500, width: '100%' }}>
        <DataGrid
          rows={investments}
          columns={columns}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          pageSizeOptions={[5, 10, 25]}
          loading={loading}
          disableColumnMenu
          density={isMobile ? 'compact' : 'standard'}
        />
      </Paper>

      {/* Create/Edit Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle>{editingId ? 'Edit Investment' : 'New Investment'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <Controller name="year" control={control} render={({ field }) => (
            <TextField {...field} label="Year" type="number" fullWidth inputProps={{ min: 2000 }} error={!!errors.year} helperText={errors.year?.message} />
          )} />
          <Controller name="investorName" control={control} render={({ field }) => (
            <TextField {...field} label="Investor Name" fullWidth error={!!errors.investorName} helperText={errors.investorName?.message} />
          )} />
          <Controller name="contactMobile" control={control} render={({ field }) => (
            <TextField {...field} label="Contact Mobile" fullWidth error={!!errors.contactMobile} helperText={errors.contactMobile?.message} />
          )} />
          <Controller name="investmentType" control={control} render={({ field }) => (
            <TextField {...field} label="Investment Type" select fullWidth error={!!errors.investmentType} helperText={errors.investmentType?.message}>
              {INVESTMENT_TYPES.map((type) => (<MenuItem key={type} value={type}>{getTypeLabel(type)}</MenuItem>))}
            </TextField>
          )} />
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller name="totalAmount" control={control} render={({ field }) => (
                <TextField {...field} label="Total Amount (₹)" type="number" fullWidth InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} error={!!errors.totalAmount} helperText={errors.totalAmount?.message} onChange={(e) => field.onChange(parseFloat(e.target.value))} />
              )} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller name="investedAmount" control={control} render={({ field }) => (
                <TextField {...field} label="Already Invested (₹)" type="number" fullWidth InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} error={!!errors.investedAmount} helperText={errors.investedAmount?.message} onChange={(e) => field.onChange(parseFloat(e.target.value))} />
              )} />
            </Grid>
          </Grid>
          <Controller name="investmentDate" control={control} render={({ field }) => (
            <TextField {...field} label="Investment Date" type="date" fullWidth InputLabelProps={{ shrink: true }} error={!!errors.investmentDate} helperText={errors.investmentDate?.message} />
          )} />
          <Controller name="paymentMode" control={control} render={({ field }) => (
            <TextField {...field} label="Payment Mode" select fullWidth>
              {PAYMENT_MODES.map((mode) => (<MenuItem key={mode} value={mode}>{getModeLabel(mode)}</MenuItem>))}
            </TextField>
          )} />
          <Controller name="referenceNumber" control={control} render={({ field }) => (
            <TextField {...field} label="Reference Number" fullWidth helperText="Transaction/UTR number (optional)" />
          )} />
          <Controller name="remarks" control={control} render={({ field }) => (
            <TextField {...field} label="Remarks" multiline rows={2} fullWidth />
          )} />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(onSubmit)}>
            {editingId ? 'Update' : 'Create Investment'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={openPaymentDialog} onClose={() => setOpenPaymentDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Record Payment - {selectedInvestment?.investmentNumber}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          {selectedInvestment && (
            <Box sx={{ mb: 2, p: 2, bgcolor: 'background.paper', borderRadius: 1 }}>
              <Typography variant="body2"><strong>Investor:</strong> {selectedInvestment.investorName}</Typography>
              <Typography variant="body2"><strong>Total:</strong> ₹{selectedInvestment.totalAmount?.toLocaleString()}</Typography>
              <Typography variant="body2"><strong>Invested:</strong> ₹{selectedInvestment.investedAmount?.toLocaleString()}</Typography>
              <Typography variant="body2" color="warning.main"><strong>Remaining:</strong> ₹{selectedInvestment.remainingAmount?.toLocaleString()}</Typography>
            </Box>
          )}
          <Controller name="amount" control={paymentForm.control} render={({ field }) => (
            <TextField {...field} label="Payment Amount (₹)" type="number" fullWidth InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} error={!!paymentForm.formState.errors.amount} helperText={paymentForm.formState.errors.amount?.message} onChange={(e) => field.onChange(parseFloat(e.target.value))} />
          )} />
          <Controller name="paymentMode" control={paymentForm.control} render={({ field }) => (
            <TextField {...field} label="Payment Mode" select fullWidth error={!!paymentForm.formState.errors.paymentMode} helperText={paymentForm.formState.errors.paymentMode?.message}>
              {PAYMENT_MODES.map((mode) => (<MenuItem key={mode} value={mode}>{getModeLabel(mode)}</MenuItem>))}
            </TextField>
          )} />
          <Controller name="referenceNumber" control={paymentForm.control} render={({ field }) => (
            <TextField {...field} label="Reference Number" fullWidth helperText="Transaction/UTR number (optional)" />
          )} />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenPaymentDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={paymentForm.handleSubmit(handleRecordPayment)}>
            Record Payment
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default CapitalPage;
