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
  Tabs,
  Tab,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  LocalShipping as TruckIcon,
  Factory as FactoryIcon,
  Inventory as InventoryIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  AccountBalanceWallet as WalletIcon,
  Description as DocIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { coalApi, supplierApi, paymentApi } from '../services/api';

const purchaseSchema = yup.object({
  supplierId: yup.number().min(1).required('Supplier is required'),
  purchaseDate: yup.date().required('Purchase date is required'),
  quantityTons: yup.number().required('Quantity is required').min(0.01),
  pricePerTon: yup.number().required('Price is required').min(0.01),
  totalAmount: yup.number().min(0),
  transportationCost: yup.number().min(0).notRequired(),
  loadingUnloadingCost: yup.number().min(0).notRequired(),
  truckNumber: yup.string().max(50),
  remarks: yup.string(),
  // paymentMode and paidAmount removed from create schema - backend handles auto-generation
});

const consumptionSchema = yup.object({
  consumptionDate: yup.date().required('Consumption date is required'),
  quantityConsumedTons: yup.number().required('Quantity is required').min(0.01),
  batchId: yup.number().min(1).notRequired(),
  shift: yup.string().max(20).notRequired(),
  workerId: yup.number().min(1).notRequired(),
  remarks: yup.string(),
});

const paymentSchema = yup.object({
  amount: yup.number().required('Amount is required').min(0.01),
  paymentDate: yup.date().required('Payment date is required'),
  paymentMode: yup.string().required('Payment mode is required'),
  referenceNumber: yup.string().max(50).notRequired(),
  remarks: yup.string(),
});

const PAYMENT_MODES = ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'];

export const CoalPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { enqueueSnackbar } = useSnackbar();
  const [tabValue, setTabValue] = useState(0);
  const [purchases, setPurchases] = useState([]);
  const [consumptions, setConsumptions] = useState([]);
  const [stock, setStock] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [suppliers, setSuppliers] = useState([]);
  const [paginationModel, setPaginationModel] = useState({ pageSize: 10, page: 0 });
  const [purchasesTotalRows, setPurchasesTotalRows] = useState(0);
  const [consumptionsTotalRows, setConsumptionsTotalRows] = useState(0);

  const [openPurchaseDialog, setOpenPurchaseDialog] = useState(false);

  const {
    control: purchaseControl,
    handleSubmit: handlePurchaseSubmit,
    formState: { purchaseErrors },
    reset: resetPurchase,
  } = useForm({
    resolver: yupResolver(purchaseSchema),
    defaultValues: {
      purchaseNumber: '',
      supplierId: null,
      purchaseDate: new Date().toISOString().split('T')[0],
      quantityTons: '',
      pricePerTon: '',
      totalAmount: '',
      transportationCost: undefined,
      loadingUnloadingCost: undefined,
      truckNumber: '',
      remarks: '',
    },
    mode: 'onChange',
  });

  const watchQuantityTons = purchaseControl?.watch?.('quantityTons') || '';
  const watchPricePerTon = purchaseControl?.watch?.('pricePerTon') || '';
  const watchTransportCost = purchaseControl?.watch?.('transportationCost') || '';
  const watchLoadingCost = purchaseControl?.watch?.('loadingUnloadingCost') || '';

  useEffect(() => {
    const qty = parseFloat(watchQuantityTons) || 0;
    const price = parseFloat(watchPricePerTon) || 0;
    const transport = parseFloat(watchTransportCost) || 0;
    const loadCost = parseFloat(watchLoadingCost) || 0;
    const total = (qty * price) + transport + loadCost;
    if (total > 0) {
      resetPurchase((formValues) => ({ ...formValues, totalAmount: total.toString() }));
    }
  }, [watchQuantityTons, watchPricePerTon, watchTransportCost, watchLoadingCost, resetPurchase]);

  const [openConsumptionDialog, setOpenConsumptionDialog] = useState(false);
  const {
    control: consumptionControl,
    handleSubmit: handleConsumptionSubmit,
    formState: { consumptionErrors },
    reset: resetConsumption,
  } = useForm({
    resolver: yupResolver(consumptionSchema),
    defaultValues: {
      consumptionDate: new Date().toISOString().split('T')[0],
      quantityConsumedTons: '',
      batchId: undefined,
      shift: '',
      workerId: undefined,
      remarks: '',
    },
    mode: 'onChange',
  });

  const loadPurchases = useCallback(async () => {
    try {
      setLoading(true);
      const response = await coalApi.getPurchases(paginationModel.page, paginationModel.pageSize, searchText);
      const data = response.data?.data;
      setPurchases(data?.content || []);
      setPurchasesTotalRows(data?.totalElements || 0);
    } catch (error) {
      enqueueSnackbar('Failed to load purchases', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, searchText, enqueueSnackbar]);

  const loadConsumptions = useCallback(async () => {
    try {
      setLoading(true);
      const response = await coalApi.getConsumptions(paginationModel.page, paginationModel.pageSize, searchText);
      const data = response.data?.data;
      setConsumptions(data?.content || []);
      setConsumptionsTotalRows(data?.totalElements || 0);
    } catch (error) {
      enqueueSnackbar('Failed to load consumptions', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [paginationModel.page, paginationModel.pageSize, searchText, enqueueSnackbar]);

  const loadStock = useCallback(async () => {
    try {
      const response = await coalApi.getStock();
      setStock(response?.data?.data || null);
    } catch (error) {
      enqueueSnackbar('Failed to load stock', { variant: 'error' });
    }
  }, [enqueueSnackbar]);

  const loadSuppliers = useCallback(async () => {
    try {
      const response = await supplierApi.getAll(0, 200, '');
      setSuppliers(response?.data?.data?.content || []);
    } catch (error) {
      enqueueSnackbar('Failed to load suppliers', { variant: 'error' });
    }
  }, [enqueueSnackbar]);

  useEffect(() => {
    loadPurchases();
    loadConsumptions();
    loadStock();
    loadSuppliers();
  }, [loadPurchases, loadConsumptions, loadStock, loadSuppliers, paginationModel, searchText, tabValue]);

  const onSubmitPurchase = async (data) => {
    try {
      setLoading(true);
      // Build payload - drop empty strings for BigDecimal costs, only send non-null values
      // Do NOT send paidAmount/paymentMode from create UI (backend auto-generates)
      const submitData = {
        supplierId: parseInt(data.supplierId) || undefined,
        purchaseDate: data.purchaseDate,
        quantityTons: parseFloat(data.quantityTons) || 0,
        pricePerTon: parseFloat(data.pricePerTon) || 0,
        totalAmount: data.totalAmount ? parseFloat(data.totalAmount) : undefined,
        // transportationCost and loadingUnloadingCost: send null if empty string, otherwise the number
        transportationCost: data.transportationCost !== undefined && data.transportationCost !== '' ? parseFloat(data.transportationCost) : null,
        loadingUnloadingCost: data.loadingUnloadingCost !== undefined && data.loadingUnloadingCost !== '' ? parseFloat(data.loadingUnloadingCost) : null,
        truckNumber: data.truckNumber || undefined,
        remarks: data.remarks || undefined,
        // paidAmount and paymentMode omitted - backend sets these
      };
      await coalApi.createPurchase(submitData);
      enqueueSnackbar('Coal purchase created successfully', { variant: 'success' });
      setOpenPurchaseDialog(false);
      resetPurchase();
      await loadPurchases();
      await loadStock();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to create purchase', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const onSubmitConsumption = async (data) => {
    try {
      setLoading(true);
      await coalApi.createConsumption(data);
      enqueueSnackbar('Coal consumption recorded successfully', { variant: 'success' });
      setOpenConsumptionDialog(false);
      resetConsumption();
      await loadConsumptions();
      await loadStock();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to record consumption', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleDeletePurchase = (id) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDeletePurchase = async () => {
    try {
      await coalApi.deletePurchase(deletingId);
      enqueueSnackbar('Coal purchase deleted successfully', { variant: 'success' });
      await loadPurchases();
      await loadStock();
      setDeleteDialogOpen(false);
      setDeletingId(null);
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to delete purchase', { variant: 'error' });
    }
  };

  const cancelDeletePurchase = () => {
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
    setSearchText('');
    setPaginationModel({ pageSize: 10, page: 0 });
  };

  // Add Payment (against a purchase)
  const [openPaymentDialog, setOpenPaymentDialog] = useState(false);
  const [paymentPurchase, setPaymentPurchase] = useState(null);
  const [paymentOutstanding, setPaymentOutstanding] = useState(null);
  const {
    control: paymentControl,
    handleSubmit: handlePaymentSubmit,
    formState: { paymentErrors },
    reset: resetPayment,
  } = useForm({
    resolver: yupResolver(paymentSchema),
    defaultValues: {
      amount: '',
      paymentDate: new Date().toISOString().split('T')[0],
      paymentMode: '',
      referenceNumber: '',
      remarks: '',
    },
    mode: 'onChange',
  });

  const handleAddPayment = async (purchase) => {
    setPaymentPurchase(purchase);
    resetPayment();
    setOpenPaymentDialog(true);
    try {
      const res = await coalApi.getPurchaseOutstanding(purchase.id);
      setPaymentOutstanding(res.data?.data ?? null);
    } catch {
      setPaymentOutstanding(null);
    }
  };

  const handleClosePaymentDialog = () => {
    setOpenPaymentDialog(false);
    setPaymentPurchase(null);
    setPaymentOutstanding(null);
    resetPayment();
  };

  const onSubmitPayment = async (data) => {
    try {
      setLoading(true);
      await paymentApi.create({
        supplierId: paymentPurchase.supplierId,
        purchaseId: paymentPurchase.id,
        direction: 'OUTGOING',
        paymentForPurchase: true,
        amount: parseFloat(data.amount),
        paymentDate: data.paymentDate,
        paymentMode: data.paymentMode,
        referenceNumber: data.referenceNumber || undefined,
        remarks: data.remarks || undefined,
      });
      enqueueSnackbar('Payment recorded successfully', { variant: 'success' });
      await loadPurchases();
      handleClosePaymentDialog();
    } catch (error) {
      enqueueSnackbar(error.response?.data?.message || 'Failed to record payment', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const purchaseColumns = [
    { field: 'purchaseNumber', headerName: 'Purchase No.', width: 140,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <DocIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography variant="body2" sx={{ fontWeight: 500 }}>{params.value}</Typography>
        </Box>
      ) },
    { field: 'supplierName', headerName: 'Supplier', width: 140,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <PersonIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography variant="body2">{params.value}</Typography>
        </Box>
      ) },
    { field: 'purchaseDate', headerName: 'Date', width: 110,
      valueFormatter: (params) => params.value ? new Date(params.value).toLocaleDateString('en-IN') : '-' },
    { field: 'quantityTons', headerName: 'Qty (Tons)', width: 100,
      valueFormatter: (params) => Number(params.value)?.toFixed(2) },
    { field: 'pricePerTon', headerName: 'Price/Ton', width: 110,
      valueFormatter: (params) => `₹${Number(params.value)?.toLocaleString() ?? ''}` },
    { field: 'totalAmount', headerName: 'Total Amount', width: 120,
      valueFormatter: (params) => `₹${Number(params.value)?.toLocaleString() ?? ''}` },
    { field: 'paidAmount', headerName: 'Paid Amount', width: 120,
      valueFormatter: (params) => params.value ? `₹${Number(params.value)?.toLocaleString() ?? ''}` : '-',
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="body2" sx={{ color: params.value ? 'success.main' : 'text.secondary' }}>
            {params.value ? `₹${Number(params.value)?.toLocaleString() ?? ''}` : '-'}
          </Typography>
          <TrendingUpIcon sx={{ fontSize: 14, color: params.value ? 'success.main' : 'text.secondary' }} />
        </Box>
      ),
    },
    { field: 'truckNumber', headerName: 'Truck No.', width: 110 },
    {
      field: 'outstandingAmount',
      headerName: 'Outstanding',
      width: 120,
      valueFormatter: (params) => params.value ? `₹${Number(params.value)?.toLocaleString() ?? ''}` : '-',
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="body2" sx={{ color: params.value > 0 ? 'error.main' : 'success.main' }}>
            {params.value ? `₹${Number(params.value)?.toLocaleString() ?? ''}` : 'Paid'}
          </Typography>
          {params.value > 0 && (
            <TrendingDownIcon sx={{ fontSize: 14, color: 'error.main' }} />
          )}
        </Box>
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title="Add Payment">
            <IconButton size="small" onClick={() => handleAddPayment(params.row)} color="primary">
              <WalletIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Purchase">
            <IconButton size="small" onClick={() => handleDeletePurchase(params.id)} color="error">
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  const consumptionColumns = [
    { field: 'consumptionDate', headerName: 'Date', width: 110,
      valueFormatter: (params) => params.value ? new Date(params.value).toLocaleDateString('en-IN') : '-' },
    { field: 'batchId', headerName: 'Batch ID', width: 90 },
    { field: 'workerId', headerName: 'Worker ID', width: 90 },
    { field: 'quantityConsumedTons', headerName: 'Qty Consumed (Tons)', width: 140,
      valueFormatter: (params) => Number(params.value)?.toFixed(2) },
    { field: 'shift', headerName: 'Shift', width: 90 },
    { field: 'remarks', headerName: 'Remarks', width: 200 },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Page Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexDirection: isMobile ? 'column' : 'row' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.25 }}>
            Coal Management
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Track purchases, consumption, and inventory stock
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setOpenPurchaseDialog(true)}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            Add Purchase
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setOpenConsumptionDialog(true)}
            sx={{ textTransform: 'none', fontWeight: 600, bgcolor: 'secondary.main', '&:hover': { bgcolor: 'secondary.dark' } }}
          >
            Record Consumption
          </Button>
        </Box>
      </Box>

      {/* Stock Summary Cards */}
      {stock && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={6} sm={3}>
            <Paper
              sx={{
                p: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                borderRadius: 2,
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                borderLeft: `4px solid ${theme.palette.info.main}`,
                height: '100%',
              }}
            >
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  bgcolor: `${theme.palette.info.main}15`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: theme.palette.info.main,
                  flexShrink: 0,
                }}
              >
                <InventoryIcon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 0.25 }}>
                  Opening Stock
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                  {Number(stock.openingStockTons)?.toFixed(2)} t
                </Typography>
              </Box>
            </Paper>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Paper
              sx={{
                p: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                borderRadius: 2,
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                borderLeft: `4px solid ${theme.palette.success.main}`,
                height: '100%',
              }}
            >
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  bgcolor: `${theme.palette.success.main}15`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: theme.palette.success.main,
                  flexShrink: 0,
                }}
              >
                <TruckIcon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 0.25 }}>
                  Total Purchased
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                    {Number(stock.totalPurchasedTons)?.toFixed(2)} t
                  </Typography>
                  <TrendingUpIcon sx={{ fontSize: 16, color: 'success.main' }} />
                </Box>
              </Box>
            </Paper>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Paper
              sx={{
                p: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                borderRadius: 2,
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                borderLeft: `4px solid ${theme.palette.warning.main}`,
                height: '100%',
              }}
            >
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  bgcolor: `${theme.palette.warning.main}15`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: theme.palette.warning.main,
                  flexShrink: 0,
                }}
              >
                <FactoryIcon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 0.25 }}>
                  Total Consumed
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                    {Number(stock.totalConsumedTons)?.toFixed(2)} t
                  </Typography>
                  <TrendingDownIcon sx={{ fontSize: 16, color: 'error.main' }} />
                </Box>
              </Box>
            </Paper>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Paper
              sx={{
                p: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                borderRadius: 2,
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                borderLeft: `4px solid ${(stock.closingStockTons < 10 ? theme.palette.error : theme.palette.primary).main}`,
                height: '100%',
              }}
            >
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  bgcolor: `${(stock.closingStockTons < 10 ? theme.palette.error : theme.palette.primary).main}15`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: (stock.closingStockTons < 10 ? theme.palette.error : theme.palette.primary).main,
                  flexShrink: 0,
                }}
              >
                <WalletIcon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 0.25 }}>
                  Closing Stock
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                  {Number(stock.closingStockTons)?.toFixed(2)} t
                </Typography>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* Tabs + Search + DataGrid */}
      <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 52 },
          }}
        >
          <Tab label={<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><TruckIcon fontSize="small" />Purchases</Box>} />
          <Tab label={<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><FactoryIcon fontSize="small" />Consumptions</Box>} />
        </Tabs>

        <Box sx={{ px: 2, pt: 2, pb: 1 }}>
          <TextField
            fullWidth
            placeholder={`Search ${tabValue === 0 ? 'purchases by number or truck' : 'consumptions by batch or shift'}...`}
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
        </Box>

        <Box sx={{ height: isMobile ? 400 : 480, px: 2, pb: 2 }}>
          {tabValue === 0 ? (
            <DataGrid
              rows={purchases}
              columns={purchaseColumns}
              paginationMode="server"
              paginationModel={paginationModel}
              onPaginationModelChange={setPaginationModel}
              rowCount={purchasesTotalRows}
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
          ) : (
            <DataGrid
              rows={consumptions}
              columns={consumptionColumns}
              paginationMode="server"
              paginationModel={paginationModel}
              onPaginationModelChange={setPaginationModel}
              rowCount={consumptionsTotalRows}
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
          )}
        </Box>
      </Paper>

      {/* Add Purchase Dialog */}
      <Dialog open={openPurchaseDialog} onClose={() => setOpenPurchaseDialog(false)} maxWidth="sm" fullWidth fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: 2 } }}>
        <DialogTitle sx={{ pb: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: 'primary.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <TruckIcon sx={{ color: '#fff', fontSize: 18 }} />
          </Box>
          Add Coal Purchase
        </DialogTitle>
        <form onSubmit={handlePurchaseSubmit(onSubmitPurchase)}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Divider />

            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11 }}>
              Purchase Details
            </Typography>

            <Controller name="supplierId" control={purchaseControl} render={({ field }) => (
              <FormControl fullWidth error={!!purchaseErrors.supplierId}>
                <InputLabel>Supplier *</InputLabel>
                <Select {...field} label="Supplier *" onChange={(e) => field.onChange(e.target.value)} value={field.value || ''}>
                  <MenuItem value="">Select Supplier</MenuItem>
                  {suppliers.map((s) => (<MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>))}
                </Select>
                {purchaseErrors.supplierId && <Typography variant="caption" color="error">{purchaseErrors.supplierId.message}</Typography>}
              </FormControl>
            )} />

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller name="purchaseDate" control={purchaseControl} render={({ field }) => (
                  <TextField {...field} label="Purchase Date" type="date" fullWidth InputLabelProps={{ shrink: true }}
                    error={!!purchaseErrors.purchaseDate} helperText={purchaseErrors.purchaseDate?.message}
                    onChange={(e) => field.onChange(e.target.value)} />
                )} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller name="truckNumber" control={purchaseControl} render={({ field }) => (
                  <TextField {...field} label="Truck Number" fullWidth />
                )} />
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller name="quantityTons" control={purchaseControl} render={({ field }) => (
                  <TextField {...field} label="Quantity (Tons)" type="number" fullWidth
                    error={!!purchaseErrors.quantityTons} helperText={purchaseErrors.quantityTons?.message}
                    inputProps={{ type: 'number', step: '0.01' }} onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : '')} />
                )} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller name="pricePerTon" control={purchaseControl} render={({ field }) => (
                  <TextField {...field} label="Price per Ton (₹)" type="number" fullWidth
                    error={!!purchaseErrors.pricePerTon} helperText={purchaseErrors.pricePerTon?.message}
                    inputProps={{ type: 'number', step: '0.01' }} onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : '')} />
                )} />
              </Grid>
            </Grid>

            <Divider />
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11 }}>
              Transport & Notes
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller name="remarks" control={purchaseControl} render={({ field }) => (
                  <TextField {...field} label="Remarks" multiline rows={2} fullWidth />
                )} />
              </Grid>
            </Grid>

            <Divider />
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11 }}>
              Payment Details
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller name="paidAmount" control={purchaseControl} render={({ field }) => (
                  <TextField {...field} label="Paid Amount (₹)" type="number" fullWidth
                    inputProps={{ type: 'number', step: '0.01' }} onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)} />
                )} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller name="paymentMode" control={purchaseControl} render={({ field }) => (
                  <FormControl fullWidth>
                    <InputLabel>Payment Mode</InputLabel>
                    <Select {...field} label="Payment Mode" onChange={(e) => field.onChange(e.target.value)} value={field.value || ''}>
                      <MenuItem value="">Select Mode</MenuItem>
                      <MenuItem value="CASH">Cash</MenuItem>
                      <MenuItem value="CHEQUE">Cheque</MenuItem>
                      <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
                      <MenuItem value="UPI">UPI</MenuItem>
                    </Select>
                  </FormControl>
                )} />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
            <Button onClick={() => setOpenPurchaseDialog(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
            <Button variant="contained" type="submit" disabled={loading} sx={{ textTransform: 'none', fontWeight: 600 }}>
              {loading ? 'Creating...' : 'Create Purchase'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Add Consumption Dialog */}
      <Dialog open={openConsumptionDialog} onClose={() => setOpenConsumptionDialog(false)} maxWidth="sm" fullWidth fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: 2 } }}>
        <DialogTitle sx={{ pb: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: 'secondary.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FactoryIcon sx={{ color: '#fff', fontSize: 18 }} />
          </Box>
          Record Coal Consumption
        </DialogTitle>
        <form onSubmit={handleConsumptionSubmit(onSubmitConsumption)}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Divider />
            <Controller name="consumptionDate" control={consumptionControl} render={({ field }) => (
              <TextField {...field} label="Consumption Date" type="date" fullWidth InputLabelProps={{ shrink: true }}
                error={!!consumptionErrors.consumptionDate} helperText={consumptionErrors.consumptionDate?.message}
                onChange={(e) => field.onChange(e.target.value)} />
            )} />
            <Controller name="quantityConsumedTons" control={consumptionControl} render={({ field }) => (
              <TextField {...field} label="Quantity Consumed (Tons)" type="number" fullWidth
                error={!!consumptionErrors.quantityConsumedTons} helperText={consumptionErrors.quantityConsumedTons?.message}
                inputProps={{ type: 'number', step: '0.01' }} onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : '')} />
            )} />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller name="batchId" control={consumptionControl} render={({ field }) => (
                  <TextField {...field} label="Batch ID" type="number" fullWidth
                    inputProps={{ type: 'number' }} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)} />
                )} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller name="workerId" control={consumptionControl} render={({ field }) => (
                  <TextField {...field} label="Worker ID" type="number" fullWidth
                    inputProps={{ type: 'number' }} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)} />
                )} />
              </Grid>
            </Grid>
            <Controller name="shift" control={consumptionControl} render={({ field }) => (
              <TextField {...field} label="Shift" fullWidth placeholder="e.g., Morning, Afternoon, Night" />
            )} />
            <Controller name="remarks" control={consumptionControl} render={({ field }) => (
              <TextField {...field} label="Remarks" multiline rows={2} fullWidth />
            )} />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
            <Button onClick={() => setOpenConsumptionDialog(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
            <Button variant="contained" color="secondary" type="submit" disabled={loading} sx={{ textTransform: 'none', fontWeight: 600 }}>
              {loading ? 'Recording...' : 'Record Consumption'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={cancelDeletePurchase} maxWidth="xs" fullWidth
        PaperProps={{ sx: { borderRadius: 2 } }}>
        <DialogTitle sx={{ pb: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: 'error.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <DeleteIcon sx={{ color: '#fff', fontSize: 18 }} />
            </Box>
            Delete Purchase
          </Box>
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.7 }}>
            Are you sure you want to delete this coal purchase? This action cannot be undone and will adjust stock records.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
          <Button onClick={cancelDeletePurchase} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button onClick={confirmDeletePurchase} color="error" variant="contained" sx={{ textTransform: 'none', fontWeight: 600 }}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Payment Dialog (against a purchase) */}
      <Dialog open={openPaymentDialog} onClose={handleClosePaymentDialog} maxWidth="sm" fullWidth fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: 2 } }}>
        <DialogTitle sx={{ pb: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: 'success.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <WalletIcon sx={{ color: '#fff', fontSize: 18 }} />
          </Box>
          Add Payment - {paymentPurchase?.purchaseNumber || ''}
        </DialogTitle>
        <form onSubmit={handlePaymentSubmit(onSubmitPayment)}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Total: <Typography component="span" variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    ₹{Number(paymentPurchase?.totalAmount)?.toLocaleString('en-IN')}
                  </Typography>
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Outstanding: <Typography component="span" variant="body2" sx={{ fontWeight: 600, color: paymentOutstanding > 0 ? 'error.main' : 'success.main' }}>
                    {paymentOutstanding != null ? `₹${Number(paymentOutstanding)?.toLocaleString('en-IN')}` : '...'}
                  </Typography>
                </Typography>
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller name="amount" control={paymentControl} render={({ field }) => (
                  <TextField {...field} label="Amount (₹)" type="number" fullWidth
                    error={!!paymentErrors.amount} helperText={paymentErrors.amount?.message}
                    inputProps={{ type: 'number', step: '0.01' }} onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : '')} />
                )} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller name="paymentDate" control={paymentControl} render={({ field }) => (
                  <TextField {...field} label="Payment Date" type="date" fullWidth InputLabelProps={{ shrink: true }}
                    error={!!paymentErrors.paymentDate} helperText={paymentErrors.paymentDate?.message}
                    onChange={(e) => field.onChange(e.target.value)} />
                )} />
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller name="paymentMode" control={paymentControl} render={({ field }) => (
                  <TextField select {...field} label="Payment Mode" fullWidth
                    value={field.value || ''} error={!!paymentErrors.paymentMode} helperText={paymentErrors.paymentMode?.message}
                    onChange={(e) => field.onChange(e.target.value)}>
                    {PAYMENT_MODES.map((m) => (<MenuItem key={m} value={m}>{m.replace('_', ' ')}</MenuItem>))}
                  </TextField>
                )} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller name="referenceNumber" control={paymentControl} render={({ field }) => (
                  <TextField {...field} label="Reference Number" fullWidth />
                )} />
              </Grid>
            </Grid>
            <Controller name="remarks" control={paymentControl} render={({ field }) => (
              <TextField {...field} label="Remarks" multiline rows={2} fullWidth />
            )} />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
            <Button onClick={handleClosePaymentDialog} sx={{ textTransform: 'none' }}>Cancel</Button>
            <Button variant="contained" type="submit" disabled={loading} sx={{ textTransform: 'none', fontWeight: 600 }}>
              {loading ? 'Recording...' : 'Record Payment'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Container>
  );
};

export default CoalPage;