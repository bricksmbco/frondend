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
  MenuItem,
  Grid,
  Divider,
  FormControl,
  InputLabel,
  Select,
  Card,
  CardContent,
  Stack,
  LinearProgress,
  Alert,
  CircularProgress,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Search as SearchIcon,
  Cancel as CancelIcon,
  Upload as UploadIcon,
  FolderOpen as FolderIcon,
  CloudUpload as CloudUploadIcon,
  AttachFile as AttachFileIcon,
  Close as CloseIcon,
  Home as HomeIcon,
  CalendarMonth as CalendarIcon,
  Payment as PaymentIcon,
  AccountBalanceWallet as WalletIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { rentApi } from '../services/api';

const rentSchema = yup.object({
  rentNumber: yup.string().max(50),
  rentType: yup.string().required('Rent type is required').oneOf(['LAND_RENT', 'CHIMNEY_RENT']),
  ownerName: yup.string().required('Owner name is required').max(200),
  ownerMobile: yup.string().transform((val) => (val === '' ? undefined : val)).matches(/^[0-9]{10}$/, 'Mobile number must be 10 digits').notRequired(),
  ownerAddress: yup.string().transform((val) => (val === '' ? undefined : val)).max(500).notRequired(),
  khasra: yup.string().max(50).notRequired(),
  kata: yup.string().max(50).notRequired(),
  plotNumber: yup.string().max(50).notRequired(),
  surveyNumber: yup.string().max(50).notRequired(),
  village: yup.string().max(100).notRequired(),
  taluka: yup.string().max(100).notRequired(),
  district: yup.string().max(100).notRequired(),
  state: yup.string().max(100).notRequired(),
  landArea: yup.number().transform((val) => (isNaN(val) ? undefined : val)).min(0).notRequired(),
  landAreaUnit: yup.string().max(20).notRequired(),
  landType: yup.string().max(50).notRequired(),
  rentAmount: yup.number().required('Rent amount is required').min(0.01, 'Rent amount must be greater than 0'),
  rentPeriod: yup.string().max(20).notRequired(),
  validFrom: yup.date().required('Valid from date is required'),
  validUntil: yup.date().nullable(),
  paymentMode: yup.string().oneOf(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']).notRequired(),
  referenceNumber: yup.string().max(100).notRequired(),
  remarks: yup.string().transform((val) => (val === '' ? undefined : val)).max(1000).notRequired(),
});

// ─── Stat Card ───────────────────────────────────────────────────────────────
const StatCard = ({ icon, label, value, color }) => {
  const theme = useTheme();
  return (
    <Card sx={{ boxShadow: 'none', border: `1px solid ${theme.palette.divider}`, borderRadius: 2 }}>
      <CardContent sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ width: 40, height: 40, borderRadius: 1, bgcolor: `${color}.light`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {icon}
        </Box>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{value}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{label}</Typography>
        </Box>
      </CardContent>
    </Card>
  );
};

// ─── Section Label ────────────────────────────────────────────────────────────
const SectionLabel = ({ icon, title }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, mt: 1 }}>
    {icon}
    <Typography variant="subtitle2" sx={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, color: 'text.secondary' }}>
      {title}
    </Typography>
  </Box>
);

export const RentPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { enqueueSnackbar } = useSnackbar();
  const [rents, setRents] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [openDocDialog, setOpenDocDialog] = useState(false);
  const [selectedRent, setSelectedRent] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [filterType, setFilterType] = useState('');
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
  const [totalRows, setTotalRows] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [stats, setStats] = useState({ total: 0, active: 0, totalAmount: 0 });

  // Payment dialog state
  const [openPaymentDialog, setOpenPaymentDialog] = useState(false);
  const [payments, setPayments] = useState([]);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentPage, setPaymentPage] = useState(0);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(rentSchema),
    defaultValues: {
      rentNumber: '',
      rentType: 'LAND_RENT',
      ownerName: '',
      ownerMobile: '',
      ownerAddress: '',
      khasra: '',
      kata: '',
      plotNumber: '',
      surveyNumber: '',
      village: '',
      taluka: '',
      district: '',
      state: '',
      landArea: undefined,
      landAreaUnit: 'acres',
      landType: '',
      rentAmount: undefined,
      rentPeriod: 'Monthly',
      validFrom: '',
      validUntil: '',
      paymentMode: undefined,
      referenceNumber: '',
      remarks: '',
    },
  });

  const paymentSchema = yup.object({
    paymentDate: yup.date().required('Payment date is required'),
    amount: yup.number().required('Amount is required').min(0.01, 'Amount must be greater than 0'),
    paymentMode: yup.string().required('Payment mode is required').oneOf(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']),
    referenceNumber: yup.string().max(100).notRequired(),
    remarks: yup.string().transform((val) => (val === '' ? undefined : val)).notRequired(),
  });

  const {
    control: paymentControl,
    handleSubmit: handlePaymentSubmit,
    reset: resetPayment,
    formState: { errors: paymentErrors },
  } = useForm({
    resolver: yupResolver(paymentSchema),
    defaultValues: {
      paymentDate: new Date().toISOString().split('T')[0],
      amount: undefined,
      paymentMode: undefined,
      referenceNumber: '',
      remarks: '',
    },
  });

  const fetchRents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await rentApi.getAll(paginationModel.page, paginationModel.pageSize, searchText, filterType);
      setRents(res.data.data?.content || []);
      setTotalRows(res.data.data?.totalElements || 0);
    } catch (error) {
      enqueueSnackbar('Failed to load rent records', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, searchText, filterType, enqueueSnackbar]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await rentApi.getActive();
      const active = res.data.data || [];
      setStats({
        total: active.length,
        active: active.filter(r => r.status === 'ACTIVE').length,
        totalAmount: active.reduce((sum, r) => sum + (parseFloat(r.rentAmount) || 0), 0),
      });
    } catch {
      // stats are optional
    }
  }, []);

  useEffect(() => {
    fetchRents();
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchRents, fetchStats]);

  const handleOpenDialog = (rent = null) => {
    setEditingId(rent?.id || null);
    setSelectedRent(rent);
    if (rent) {
      reset({
        rentNumber: rent.rentNumber || '',
        rentType: rent.rentType || 'LAND_RENT',
        ownerName: rent.ownerName || '',
        ownerMobile: rent.ownerMobile || '',
        ownerAddress: rent.ownerAddress || '',
        khasra: rent.khasra || '',
        kata: rent.kata || '',
        plotNumber: rent.plotNumber || '',
        surveyNumber: rent.surveyNumber || '',
        village: rent.village || '',
        taluka: rent.taluka || '',
        district: rent.district || '',
        state: rent.state || '',
        landArea: rent.landArea,
        landAreaUnit: rent.landAreaUnit || 'acres',
        landType: rent.landType || '',
        rentAmount: rent.rentAmount,
        rentPeriod: rent.rentPeriod || 'Monthly',
        validFrom: rent.validFrom ? rent.validFrom.split('T')[0] : '',
        validUntil: rent.validUntil ? rent.validUntil.split('T')[0] : '',
        paymentMode: rent.paymentMode || undefined,
        referenceNumber: rent.referenceNumber || '',
        remarks: rent.remarks || '',
      });
    } else {
      reset({
        rentNumber: '',
        rentType: 'LAND_RENT',
        ownerName: '',
        ownerMobile: '',
        ownerAddress: '',
        khasra: '',
        kata: '',
        plotNumber: '',
        surveyNumber: '',
        village: '',
        taluka: '',
        district: '',
        state: '',
        landArea: undefined,
        landAreaUnit: 'acres',
        landType: '',
        rentAmount: undefined,
        rentPeriod: 'Monthly',
        validFrom: new Date().toISOString().split('T')[0],
        validUntil: '',
        paymentMode: undefined,
        referenceNumber: '',
        remarks: '',
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingId(null);
    setSelectedRent(null);
  };

  const onSubmit = async (data) => {
    try {
      if (editingId) {
        await rentApi.update(editingId, data);
        enqueueSnackbar('Rent record updated successfully', { variant: 'success' });
      } else {
        await rentApi.create(data);
        enqueueSnackbar('Rent record created successfully', { variant: 'success' });
      }
      handleCloseDialog();
      fetchRents();
      fetchStats();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Operation failed', { variant: 'error' });
    }
  };

  const handleCancel = async (id) => {
    try {
      await rentApi.cancel(id);
      enqueueSnackbar('Rent record cancelled', { variant: 'success' });
      fetchRents();
      fetchStats();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to cancel', { variant: 'error' });
    }
  };

  // ─── Document Dialog ───────────────────────────────────────────────────────
  const handleOpenDocDialog = (rent) => {
    setSelectedRent(rent);
    setOpenDocDialog(true);
  };

  const handleDocUpload = async (file, documentName, documentType, description) => {
    if (!file || !selectedRent) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentName', documentName);
      formData.append('documentType', documentType);
      if (description) formData.append('description', description);

      await rentApi.uploadDocument(selectedRent.id, formData);
      enqueueSnackbar('Document uploaded successfully', { variant: 'success' });
      fetchRents();
      // Reload this rent's docs
      const res = await rentApi.getById(selectedRent.id);
      setSelectedRent(res.data.data);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Upload failed', { variant: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!selectedRent) return;
    try {
      await rentApi.deleteDocument(selectedRent.id, docId);
      enqueueSnackbar('Document deleted', { variant: 'success' });
      fetchRents();
      const res = await rentApi.getById(selectedRent.id);
      setSelectedRent(res.data.data);
    } catch (error) {
      enqueueSnackbar('Failed to delete document', { variant: 'error' });
    }
  };

  const handleDownloadDoc = async (rentId, docId, fileName) => {
    try {
      const response = await rentApi.downloadDocument(rentId, docId);
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      enqueueSnackbar('Failed to download document', { variant: 'error' });
    }
  };

  // ─── Payment Handlers ───────────────────────────────────────────────────────
  const fetchPayments = useCallback(async (rentId, page = 0) => {
    setPaymentLoading(true);
    try {
      const res = await rentApi.getPayments(rentId, page, 10);
      setPayments(res.data.data?.content || []);
      setPaymentPage(page);
    } catch (error) {
      enqueueSnackbar('Failed to load payments', { variant: 'error' });
    } finally {
      setPaymentLoading(false);
    }
  }, [enqueueSnackbar]);

  const handleOpenPaymentDialog = (rent) => {
    setSelectedRent(rent);
    setOpenPaymentDialog(true);
    resetPayment({
      paymentDate: new Date().toISOString().split('T')[0],
      amount: rent.outstandingBalance > 0 ? rent.outstandingBalance : rent.rentAmount,
      paymentMode: rent.paymentMode || 'CASH',
      referenceNumber: '',
      remarks: '',
    });
    fetchPayments(rent.id, 0);
  };

  const onPaymentSubmit = async (data) => {
    if (!selectedRent) return;
    try {
      await rentApi.createPayment(selectedRent.id, data);
      enqueueSnackbar('Payment recorded successfully', { variant: 'success' });
      resetPayment({
        paymentDate: new Date().toISOString().split('T')[0],
        amount: undefined,
        paymentMode: undefined,
        referenceNumber: '',
        remarks: '',
      });
      // Refresh current rent details & list
      const res = await rentApi.getById(selectedRent.id);
      setSelectedRent(res.data.data);
      fetchPayments(selectedRent.id, 0);
      fetchRents();
      fetchStats();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Payment failed', { variant: 'error' });
    }
  };

  const handleCancelPayment = async (paymentId) => {
    if (!selectedRent) return;
    try {
      await rentApi.cancelPayment(selectedRent.id, paymentId);
      enqueueSnackbar('Payment cancelled', { variant: 'info' });
      const res = await rentApi.getById(selectedRent.id);
      setSelectedRent(res.data.data);
      fetchPayments(selectedRent.id, paymentPage);
      fetchRents();
      fetchStats();
    } catch (error) {
      enqueueSnackbar('Failed to cancel payment', { variant: 'error' });
    }
  };

  const handleReversePayment = async (paymentId) => {
    if (!selectedRent) return;
    try {
      await rentApi.reversePayment(selectedRent.id, paymentId);
      enqueueSnackbar('Payment reversed', { variant: 'warning' });
      const res = await rentApi.getById(selectedRent.id);
      setSelectedRent(res.data.data);
      fetchPayments(selectedRent.id, paymentPage);
      fetchRents();
      fetchStats();
    } catch (error) {
      enqueueSnackbar('Failed to reverse payment', { variant: 'error' });
    }
  };

  // ─── Columns ────────────────────────────────────────────────────────────────
  const columns = [
    { field: 'rentNumber', headerName: 'Rent #', width: 140, minWidth: 120 },
    {
      field: 'rentType',
      headerName: 'Type',
      width: 130,
      minWidth: 100,
      renderCell: (params) => (
        <Chip
          label={params.value === 'LAND_RENT' ? '🏞️ Land Rent' : '🏭 Chimney Rent'}
          size="small"
          sx={{ fontWeight: 600 }}
        />
      ),
    },
    { field: 'ownerName', headerName: 'Owner Name', width: 160, minWidth: 120 },
    { field: 'ownerMobile', headerName: 'Mobile', width: 120, minWidth: 100 },
    {
      field: 'khasraKata',
      headerName: 'Khasra / Kata',
      width: 140,
      minWidth: 110,
      valueGetter: (params) => {
        const k = params.row.khasra || '-';
        const ka = params.row.kata || '-';
        return `${k} / ${ka}`;
      },
    },
    {
      field: 'landArea',
      headerName: 'Land Area',
      width: 120,
      minWidth: 90,
      valueGetter: (params) => params.row.landArea ? `${params.row.landArea} ${params.row.landAreaUnit || ''}` : '-',
    },
    {
      field: 'rentAmount',
      headerName: 'Rent Amount',
      width: 130,
      minWidth: 100,
      valueFormatter: (params) => `₹${params?.value?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    },
    {
      field: 'validFrom',
      headerName: 'Valid From',
      width: 120,
      minWidth: 100,
      valueFormatter: (params) => params?.value ? new Date(params.value).toLocaleDateString('en-IN') : '-',
    },
    {
      field: 'totalPaid',
      headerName: 'Total Paid',
      width: 130,
      minWidth: 100,
      valueFormatter: (params) => params?.value ? `₹${params.value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '₹0.00',
    },
    {
      field: 'outstandingBalance',
      headerName: 'Outstanding',
      width: 130,
      minWidth: 100,
      valueFormatter: (params) => params?.value ? `₹${params.value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '₹0.00',
      renderCell: (params) => {
        const balance = params.value || 0;
        return (
          <Chip
            label={`₹${balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
            color={balance > 0 ? 'warning' : 'success'}
            size="small"
            variant={balance > 0 ? 'filled' : 'outlined'}
          />
        );
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 110,
      minWidth: 90,
      renderCell: (params) => (
        <Chip
          label={params.value}
          color={params.value === 'ACTIVE' ? 'success' : params.value === 'CANCELLED' ? 'error' : 'default'}
          size="small"
        />
      ),
    },
    {
      field: 'docCount',
      headerName: 'Docs',
      width: 80,
      minWidth: 60,
      renderCell: (params) => (
        <Tooltip title="View & Upload Documents">
          <IconButton
            size="small"
            onClick={(e) => { e.stopPropagation(); handleOpenDocDialog(params.row); }}
            sx={{ color: 'primary.main' }}
          >
            <FolderIcon />
            {params.row.documents?.length > 0 && (
              <Chip label={params.row.documents.length} size="small" sx={{ ml: 0.5, height: 16, fontSize: 10 }} />
            )}
          </IconButton>
        </Tooltip>
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 140,
      minWidth: 100,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title="Pay Now">
            <IconButton
              size="small"
              onClick={(e) => { e.stopPropagation(); handleOpenPaymentDialog(params.row); }}
              disabled={params.row.status !== 'ACTIVE'}
              sx={{ color: 'success.main' }}
            >
              <PaymentIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit">
            <IconButton size="small" onClick={() => handleOpenDialog(params.row)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Cancel">
            <IconButton
              size="small"
              onClick={() => handleCancel(params.row.id)}
              disabled={params.row.status !== 'ACTIVE'}
              sx={{ color: 'error.main' }}
            >
              <CancelIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* ── Page Header ── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Rent Management
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Manage land rent and chimney rent records with document tracking
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Add Rent Record
        </Button>
      </Box>

      {/* ── Stats Cards ── */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <StatCard icon={<HomeIcon sx={{ color: 'primary.main' }} />} label="Active Rents" value={stats.total} color={{ light: theme.palette.primary.light }} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard icon={<HomeIcon sx={{ color: 'success.main' }} />} label="Total Amount (₹)" value={stats.totalAmount.toLocaleString('en-IN')} color={{ light: theme.palette.success.light }} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard icon={<CalendarIcon sx={{ color: 'warning.main' }} />} label="Land Rent" value={rents.filter(r => r.rentType === 'LAND_RENT').length} color={{ light: theme.palette.warning.light }} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard icon={<CloudUploadIcon sx={{ color: 'info.main' }} />} label="Chimney Rent" value={rents.filter(r => r.rentType === 'CHIMNEY_RENT').length} color={{ light: theme.palette.info.light }} />
        </Grid>
      </Grid>

      {/* ── Filters ── */}
      <Paper sx={{ mb: 3, p: 2, borderRadius: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={5} md={4}>
            <TextField
              fullWidth
              placeholder="Search by rent # or owner..."
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setPaginationModel((m) => ({ ...m, page: 0 }));
              }}
              InputProps={{
                startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
              }}
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={4} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Rent Type</InputLabel>
              <Select value={filterType} label="Rent Type" onChange={(e) => setFilterType(e.target.value)}>
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="LAND_RENT">🏞️ Land Rent</MenuItem>
                <MenuItem value="CHIMNEY_RENT">🏭 Chimney Rent</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3} md={2}>
            <Button fullWidth variant="outlined" onClick={fetchRents} startIcon={<SearchIcon />}>
              Search
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* ── DataGrid ── */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', mb: 3 }}>
        {loading && <LinearProgress />}
        <DataGrid
          rows={rents}
          columns={columns}
          loading={loading}
          paginationMode="server"
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          pageSizeOptions={[10, 20, 50]}
          rowCount={totalRows}
          disableRowSelectionOnClick
          getRowId={(row) => row.id}
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell': { borderBottom: `1px solid ${theme.palette.divider}` },
            '& .MuiDataGrid-columnHeaders': { borderBottom: `2px solid ${theme.palette.divider}`, bgcolor: 'background.paper' },
          }}
          slots={{
            noResultsOverlay: () => (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, gap: 1 }}>
                <FolderIcon sx={{ fontSize: 48, color: 'text.disabled' }} />
                <Typography color="text.secondary">No rent records found</Typography>
                <Button size="small" onClick={() => handleOpenDialog()} variant="outlined">
                  Add First Record
                </Button>
              </Box>
            ),
            noRowsOverlay: () => (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, gap: 1 }}>
                <CircularProgress size={40} />
                <Typography color="text.secondary">Loading rent records...</Typography>
              </Box>
            ),
          }}
        />
      </Paper>

      {/* ── Add/Edit Dialog ── */}
      <Dialog
        open={openDialog}
        onClose={handleCloseDialog}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
        TransitionProps={{ timeout: 300 }}
      >
        <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          {editingId ? <EditIcon color="primary" /> : <AddIcon color="primary" />}
          {editingId ? 'Edit Rent Record' : 'Add Rent Record'}
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {/* ── Section: Basic Info ── */}
          <SectionLabel icon={<HomeIcon fontSize="small" />} title="Basic Information" />
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller name="rentType" control={control} render={({ field }) => (
                <FormControl fullWidth error={!!errors.rentType}>
                  <InputLabel>Rent Type</InputLabel>
                  <Select {...field} label="Rent Type"
                    onChange={(e) => { field.onChange(e.target.value); }}
                  >
                    <MenuItem value="LAND_RENT">🏞️ Land Rent</MenuItem>
                    <MenuItem value="CHIMNEY_RENT">🏭 Chimney Rent</MenuItem>
                  </Select>
                  {errors.rentType && <Typography variant="caption" color="error">{errors.rentType.message}</Typography>}
                </FormControl>
              )} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller name="rentPeriod" control={control} render={({ field }) => (
                <FormControl fullWidth>
                  <InputLabel>Rent Period</InputLabel>
                  <Select {...field} label="Rent Period">
                    <MenuItem value="Monthly">Monthly</MenuItem>
                    <MenuItem value="Quarterly">Quarterly</MenuItem>
                    <MenuItem value="Half-Yearly">Half-Yearly</MenuItem>
                    <MenuItem value="Yearly">Yearly</MenuItem>
                  </Select>
                </FormControl>
              )} />
            </Grid>
          </Grid>

          <Divider sx={{ my: 1 }} />

          {/* ── Section: Owner Details ── */}
          <SectionLabel icon={<HomeIcon fontSize="small" />} title="Owner Details" />
          <Controller name="ownerName" control={control} render={({ field }) => (
            <TextField {...field} label="Owner Name *" fullWidth margin="dense"
              error={!!errors.ownerName} helperText={errors.ownerName?.message} />
          )} />
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller name="ownerMobile" control={control} render={({ field }) => (
                <TextField {...field} label="Owner Mobile" fullWidth margin="dense"
                  error={!!errors.ownerMobile} helperText={errors.ownerMobile?.message} />
              )} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller name="paymentMode" control={control} render={({ field }) => (
                <FormControl fullWidth margin="dense">
                  <InputLabel>Payment Mode</InputLabel>
                  <Select {...field} label="Payment Mode">
                    <MenuItem value="">Select...</MenuItem>
                    <MenuItem value="CASH">💵 Cash</MenuItem>
                    <MenuItem value="UPI">📱 UPI</MenuItem>
                    <MenuItem value="BANK_TRANSFER">🏦 Bank Transfer</MenuItem>
                    <MenuItem value="CHEQUE">📝 Cheque</MenuItem>
                    <MenuItem value="OTHER">📋 Other</MenuItem>
                  </Select>
                </FormControl>
              )} />
            </Grid>
          </Grid>
          <Controller name="ownerAddress" control={control} render={({ field }) => (
            <TextField {...field} label="Owner Address" multiline rows={2} fullWidth margin="dense" />
          )} />

          <Divider sx={{ my: 1 }} />

          {/* ── Section: Land Details ── */}
          <SectionLabel icon={<HomeIcon fontSize="small" />} title="Land Identification" />
          <Grid container spacing={2}>
            <Grid item xs={6} sm={3}>
              <Controller name="khasra" control={control} render={({ field }) => (
                <TextField {...field} label="Khasra No." fullWidth margin="dense" />
              )} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Controller name="kata" control={control} render={({ field }) => (
                <TextField {...field} label="Kata No." fullWidth margin="dense" />
              )} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Controller name="plotNumber" control={control} render={({ field }) => (
                <TextField {...field} label="Plot No." fullWidth margin="dense" />
              )} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Controller name="surveyNumber" control={control} render={({ field }) => (
                <TextField {...field} label="Survey No." fullWidth margin="dense" />
              )} />
            </Grid>
          </Grid>
          <Grid container spacing={2}>
            <Grid item xs={6} sm={3}>
              <Controller name="village" control={control} render={({ field }) => (
                <TextField {...field} label="Village" fullWidth margin="dense" />
              )} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Controller name="taluka" control={control} render={({ field }) => (
                <TextField {...field} label="Taluka" fullWidth margin="dense" />
              )} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Controller name="district" control={control} render={({ field }) => (
                <TextField {...field} label="District" fullWidth margin="dense" />
              )} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Controller name="state" control={control} render={({ field }) => (
                <TextField {...field} label="State" fullWidth margin="dense" />
              )} />
            </Grid>
          </Grid>
          <Grid container spacing={2}>
            <Grid item xs={6} sm={3}>
              <Controller name="landArea" control={control} render={({ field }) => (
                <TextField {...field} label="Land Area" type="number" fullWidth margin="dense"
                  onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                  inputProps={{ step: '0.01' }} />
              )} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Controller name="landAreaUnit" control={control} render={({ field }) => (
                <FormControl fullWidth margin="dense">
                  <InputLabel>Unit</InputLabel>
                  <Select {...field} label="Unit">
                    <MenuItem value="acres">Acres</MenuItem>
                    <MenuItem value="gunas">Guntas</MenuItem>
                    <MenuItem value="sqft">Sq Ft</MenuItem>
                    <MenuItem value="sqm">Sq Meters</MenuItem>
                  </Select>
                </FormControl>
              )} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Controller name="landType" control={control} render={({ field }) => (
                <TextField {...field} label="Land Type" fullWidth margin="dense" placeholder="e.g. Agricultural" />
              )} />
            </Grid>
          </Grid>

          <Divider sx={{ my: 1 }} />

          {/* ── Section: Financial ── */}
          <SectionLabel icon={<HomeIcon fontSize="small" />} title="Financial Details" />
          <Controller name="rentAmount" control={control} render={({ field }) => (
            <TextField {...field} label="Rent Amount (₹) *" type="number" fullWidth margin="dense"
              onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
              error={!!errors.rentAmount} helperText={errors.rentAmount?.message}
              inputProps={{ step: '0.01' }}
              sx={{ '& .MuiInputBase-input': { fontSize: '1.1rem', fontWeight: 600 } }}
            />
          )} />
          <Grid container spacing={2}>
            <Grid item xs={6} sm={6}>
              <Controller name="validFrom" control={control} render={({ field }) => (
                <TextField {...field} label="Valid From *" type="date" fullWidth
                  InputLabelProps={{ shrink: true }} margin="dense"
                  error={!!errors.validFrom} helperText={errors.validFrom?.message} />
              )} />
            </Grid>
            <Grid item xs={6} sm={6}>
              <Controller name="validUntil" control={control} render={({ field }) => (
                <TextField {...field} label="Valid Until" type="date" fullWidth
                  InputLabelProps={{ shrink: true }} margin="dense" />
              )} />
            </Grid>
          </Grid>
          <Controller name="referenceNumber" control={control} render={({ field }) => (
            <TextField {...field} label="Reference Number" fullWidth margin="dense" placeholder="Payment reference / cheque no." />
          )} />
          <Controller name="remarks" control={control} render={({ field }) => (
            <TextField {...field} label="Remarks" multiline rows={2} fullWidth margin="dense" />
          )} />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={handleCloseDialog} variant="outlined">Cancel</Button>
          <Button type="submit" variant="contained" autoFocus>
            {editingId ? '💾 Update Record' : '➕ Create Record'}
          </Button>
        </DialogActions>
        </form>
      </Dialog>

      {/* ── Document Dialog ── */}
      <Dialog
        open={openDocDialog}
        onClose={() => setOpenDocDialog(false)}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <FolderIcon color="primary" />
          Documents — {selectedRent?.rentNumber}
          <Chip label={selectedRent?.ownerName} size="small" color="secondary" sx={{ ml: 'auto' }} />
        </DialogTitle>
        <DialogContent dividers>
          {/* ── Upload Area ── */}
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>Upload Document</Typography>
            <DocumentUploadArea
              onUpload={handleDocUpload}
              uploading={uploading}
            />
          </Box>

          <Divider sx={{ my: 2 }} />

          {/* ── Document List ── */}
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
            Uploaded Documents ({selectedRent?.documents?.length || 0})
          </Typography>
          {selectedRent?.documents && selectedRent.documents.length > 0 ? (
            <Stack spacing={1}>
              {selectedRent.documents.map((doc) => (
                <Paper key={doc.id} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ width: 40, height: 40, borderRadius: 1, bgcolor: 'primary.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <AttachFileIcon sx={{ color: 'primary.contrastText' }} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {doc.fileName}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        {doc.documentType} • {(doc.fileSizeBytes / 1024).toFixed(1)} KB • {doc.uploadedAt?.split('T')[0]}
                      </Typography>
                    </Box>
                    <Tooltip title="Download">
                      <IconButton size="small" onClick={() => handleDownloadDoc(selectedRent.id, doc.id, doc.fileName)}>
                        <CloudUploadIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" onClick={() => handleDeleteDoc(doc.id)} color="error">
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Paper>
              ))}
            </Stack>
          ) : (
            <Alert severity="info" icon={<FolderIcon />} sx={{ mt: 1 }}>
              No documents uploaded yet. Upload your first document above.
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setOpenDocDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* ── Payment Dialog ── */}
      <Dialog
        open={openPaymentDialog}
        onClose={() => setOpenPaymentDialog(false)}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
        TransitionProps={{ timeout: 300 }}
      >
        <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          <PaymentIcon color="success" />
          Payment for Rent: {selectedRent?.rentNumber}
          <Chip label={selectedRent?.ownerName} size="small" color="secondary" sx={{ ml: 'auto' }} />
        </DialogTitle>
        <form onSubmit={handlePaymentSubmit(onPaymentSubmit)} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* ── Rent Summary ── */}
          <Box sx={{ display: 'flex', gap: 2, p: 2, bgcolor: 'background.paper', borderRadius: 2, border: `1px solid ${theme.palette.divider}` }}>
            <Box sx={{ flex: 1, textAlign: 'center', p: 1, borderRadius: 1, bgcolor: 'success.light' }}>
              <Typography variant="caption" sx={{ color: 'success.contrastText', fontWeight: 600, display: 'block' }}>Rent Amount</Typography>
              <Typography variant="h6" sx={{ color: 'success.contrastText', fontWeight: 700 }}>
                ₹{selectedRent?.rentAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </Typography>
            </Box>
            <Box sx={{ flex: 1, textAlign: 'center', p: 1, borderRadius: 1, bgcolor: 'info.light' }}>
              <Typography variant="caption" sx={{ color: 'info.contrastText', fontWeight: 600, display: 'block' }}>Total Paid</Typography>
              <Typography variant="h6" sx={{ color: 'info.contrastText', fontWeight: 700 }}>
                ₹{selectedRent?.totalPaid?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
              </Typography>
            </Box>
            <Box sx={{ flex: 1, textAlign: 'center', p: 1, borderRadius: 1, bgcolor: selectedRent?.outstandingBalance > 0 ? 'warning.light' : 'success.light' }}>
              <Typography variant="caption" sx={{ color: selectedRent?.outstandingBalance > 0 ? 'warning.contrastText' : 'success.contrastText', fontWeight: 600, display: 'block' }}>Outstanding</Typography>
              <Typography variant="h6" sx={{ color: selectedRent?.outstandingBalance > 0 ? 'warning.contrastText' : 'success.contrastText', fontWeight: 700 }}>
                ₹{selectedRent?.outstandingBalance?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ my: 1 }} />

          {/* ── Payment Form ── */}
          <SectionLabel icon={<WalletIcon fontSize="small" />} title="Record Payment" />
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller name="paymentDate" control={paymentControl} render={({ field }) => (
                <TextField {...field} label="Payment Date *" type="date" fullWidth
                  InputLabelProps={{ shrink: true }}
                  error={!!paymentErrors.paymentDate} helperText={paymentErrors.paymentDate?.message} />
              )} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller name="amount" control={paymentControl} render={({ field }) => (
                <TextField {...field} label="Amount (₹) *" type="number" fullWidth
                  onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                  error={!!paymentErrors.amount} helperText={paymentErrors.amount?.message}
                  inputProps={{ step: '0.01' }}
                  sx={{ '& .MuiInputBase-input': { fontSize: '1.1rem', fontWeight: 600 } }}
                />
              )} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller name="paymentMode" control={paymentControl} render={({ field }) => (
                <FormControl fullWidth error={!!paymentErrors.paymentMode}>
                  <InputLabel>Payment Mode *</InputLabel>
                  <Select {...field} label="Payment Mode *">
                    <MenuItem value="">Select...</MenuItem>
                    <MenuItem value="CASH">💵 Cash</MenuItem>
                    <MenuItem value="UPI">📱 UPI</MenuItem>
                    <MenuItem value="BANK_TRANSFER">🏦 Bank Transfer</MenuItem>
                    <MenuItem value="CHEQUE">📝 Cheque</MenuItem>
                    <MenuItem value="OTHER">📋 Other</MenuItem>
                  </Select>
                  {paymentErrors.paymentMode && <Typography variant="caption" color="error">{paymentErrors.paymentMode.message}</Typography>}
                </FormControl>
              )} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller name="referenceNumber" control={paymentControl} render={({ field }) => (
                <TextField {...field} label="Reference Number" fullWidth placeholder="Cheque No / UTR No" />
              )} />
            </Grid>
            <Grid item xs={12}>
              <Controller name="remarks" control={paymentControl} render={({ field }) => (
                <TextField {...field} label="Remarks" multiline rows={2} fullWidth placeholder="Payment notes (optional)" />
              )} />
            </Grid>
          </Grid>

          <Divider sx={{ my: 1 }} />

          {/* ── Payment History ── */}
          <SectionLabel icon={<CalendarIcon fontSize="small" />} title={`Payment History (${payments.length})`} />
          <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
            {paymentLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <CircularProgress size={24} />
              </Box>
            ) : payments.length > 0 ? (
              <Stack spacing={1}>
                {payments.map((p) => (
                  <Paper key={p.id} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box sx={{ width: 40, height: 40, borderRadius: 1, bgcolor: p.status === 'COMPLETED' ? 'success.light' : p.status === 'CANCELLED' ? 'error.light' : p.status === 'REVERSED' ? 'warning.light' : 'info.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <PaymentIcon sx={{ color: p.status === 'COMPLETED' ? 'success.contrastText' : p.status === 'CANCELLED' ? 'error.contrastText' : p.status === 'REVERSED' ? 'warning.contrastText' : 'info.contrastText' }} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.paymentNumber} • {p.paymentMode}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {new Date(p.paymentDate).toLocaleDateString('en-IN')} • ₹{p.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </Typography>
                        {p.referenceNumber && (
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            Ref: {p.referenceNumber}
                          </Typography>
                        )}
                      </Box>
                      <Chip label={p.status} size="small" color={p.status === 'COMPLETED' ? 'success' : p.status === 'CANCELLED' ? 'error' : p.status === 'REVERSED' ? 'warning' : 'default'} />
                      {p.status === 'COMPLETED' && (
                        <>
                          <Tooltip title="Reverse Payment">
                            <IconButton size="small" onClick={() => handleReversePayment(p.id)} color="warning">
                              <CancelIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Cancel Payment">
                            <IconButton size="small" onClick={() => handleCancelPayment(p.id)} color="error">
                              <CloseIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                    </Box>
                  </Paper>
                ))}
              </Stack>
            ) : (
              <Alert severity="info" icon={<PaymentIcon />} sx={{ mt: 1 }}>
                No payments recorded yet for this rent.
              </Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setOpenPaymentDialog(false)} variant="outlined">Close</Button>
          <Button type="submit" variant="contained" color="success" autoFocus startIcon={<PaymentIcon />}>
            Record Payment
          </Button>
        </DialogActions>
        </form>
      </Dialog>
    </Container>
  );
};

// ─── Upload Area Component ────────────────────────────────────────────────────
function DocumentUploadArea({ onUpload, uploading }) {
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [documentType, setDocumentType] = useState('OTHER');
  const [description, setDescription] = useState('');
  const fileInputRef = React.useRef(null);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileName(file.name);
      setDocumentName(file.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setFileName(file.name);
      setDocumentName(file.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleUpload = () => {
    const input = fileInputRef.current;
    const file = input?.files?.[0];
    if (!file) {
      alert('Please select a file first');
      return;
    }
    onUpload(file, documentName, documentType, description);
    // Reset
    setFileName('');
    setDocumentName('');
    setDescription('');
    input.value = '';
  };

  const docTypes = ['DEED', 'LEASE_AGREEMENT', 'OWNER_CERTIFICATE', 'TAX_RECEIPT', 'PAYMENT_RECEIPT', 'SURVEY_MAP', 'ID_PROOF', 'OTHER'];

  return (
    <Box>
      {/* Drag & Drop Zone */}
      <Box
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        sx={{
          border: '2px dashed',
          borderColor: dragOver ? 'primary.main' : 'divider',
          borderRadius: 2,
          p: 3,
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.2s',
          bgcolor: dragOver ? 'primary.lighter' : 'background.paper',
          '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
        }}
      >
        <CloudUploadIcon sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
        <Typography variant="body2" color="text.secondary">
          {fileName ? `✅ ${fileName}` : 'Click or drag file here to upload'}
        </Typography>
        <Typography variant="caption" color="text.disabled">PDF, JPG, PNG up to 10MB</Typography>
      </Box>
      <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" style={{ display: 'none' }} onChange={handleFileSelect} />

      {/* Upload Form */}
      {fileName && (
        <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Document Type</InputLabel>
                <Select value={documentType} label="Document Type" onChange={(e) => setDocumentType(e.target.value)}>
                  {docTypes.map((t) => (
                    <MenuItem key={t} value={t}>{t.replace(/_/g, ' ')}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Document Name" value={documentName}
                onChange={(e) => setDocumentName(e.target.value)} placeholder="Custom name (optional)" />
            </Grid>
          </Grid>
          <TextField fullWidth size="small" label="Description (optional)" value={description}
            onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Original deed copy" />
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button size="small" variant="outlined" onClick={() => { setFileName(''); setDocumentName(''); setDescription(''); }}>
              Clear
            </Button>
            <Button size="small" variant="contained" onClick={handleUpload} disabled={uploading} startIcon={uploading ? <CircularProgress size={16} /> : <UploadIcon />}>
              {uploading ? 'Uploading...' : 'Upload'}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}

export default RentPage;
