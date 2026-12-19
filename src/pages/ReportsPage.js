import React, { useState } from 'react';
import {
  Box,
  Container,
  Paper,
  Typography,
  useTheme,
  useMediaQuery,
  Grid,
  Card,
  CardContent,
  Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
} from '@mui/material';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Download as DownloadIcon,
  Print as PrintIcon,
  TrendingUp as TrendingUpIcon,
} from '@mui/icons-material';

// Chart color palette - theme-aware
const CHART_COLORS = {
  primary: '#6366f1',
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#06b6d4',
  secondary: '#8b5cf6',
};

const SALES_DATA = [
  { month: 'Jan', sales: 65000, collection: 55000, expenses: 20000 },
  { month: 'Feb', sales: 78000, collection: 62000, expenses: 24000 },
  { month: 'Mar', sales: 92000, collection: 78000, expenses: 28000 },
  { month: 'Apr', sales: 110000, collection: 95000, expenses: 32000 },
  { month: 'May', sales: 125000, collection: 110000, expenses: 35000 },
  { month: 'Jun', sales: 145000, collection: 130000, expenses: 42000 },
  { month: 'Jul', sales: 165000, collection: 150000, expenses: 48000 },
  { month: 'Aug', sales: 185000, collection: 170000, expenses: 52000 },
  { month: 'Sep', sales: 210000, collection: 195000, expenses: 58000 },
];

const QUALITY_DATA = [
  { name: 'Quality 1', value: 70, fill: CHART_COLORS.success },
  { name: 'Quality 2', value: 20, fill: CHART_COLORS.primary },
  { name: 'Quality 3', value: 7, fill: CHART_COLORS.warning },
  { name: 'Rejected', value: 3, fill: CHART_COLORS.error },
];

const PRODUCT_SALES = [
  { product: 'Standard Brick', value: 450000 },
  { product: 'Fire Brick', value: 280000 },
  { product: 'Hollow Block', value: 195000 },
  { product: 'Tiles', value: 125000 },
];

const DEPARTMENT_PERFORMANCE = [
  { department: 'Production', efficiency: 95, target: 100 },
  { department: 'Sales', efficiency: 88, target: 90 },
  { department: 'Dispatch', efficiency: 92, target: 95 },
  { department: 'Finance', efficiency: 99, target: 100 },
];

const PAYMENT_STATUS = [
  { status: 'Paid', value: 65, fill: CHART_COLORS.success },
  { status: 'Pending', value: 25, fill: CHART_COLORS.warning },
  { status: 'Overdue', value: 10, fill: CHART_COLORS.error },
];

export const ReportsPage = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  
  const [reportType, setReportType] = useState('sales');
  const [dateRange, setDateRange] = useState('monthly');
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState('2026-09-27');

  const handleExport = (format) => {
    alert(`Exporting ${reportType} report as ${format}`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Page Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
          Reports & Analytics
        </Typography>
        <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
          Comprehensive business insights and performance metrics
        </Typography>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Report Type</InputLabel>
              <Select
                value={reportType}
                label="Report Type"
                onChange={(e) => setReportType(e.target.value)}
              >
                <MenuItem value="sales">Sales Report</MenuItem>
                <MenuItem value="inventory">Inventory Report</MenuItem>
                <MenuItem value="production">Production Report</MenuItem>
                <MenuItem value="quality">Quality Report</MenuItem>
                <MenuItem value="payment">Payment Report</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Date Range</InputLabel>
              <Select
                value={dateRange}
                label="Date Range"
                onChange={(e) => setDateRange(e.target.value)}
              >
                <MenuItem value="daily">Daily</MenuItem>
                <MenuItem value="weekly">Weekly</MenuItem>
                <MenuItem value="monthly">Monthly</MenuItem>
                <MenuItem value="quarterly">Quarterly</MenuItem>
                <MenuItem value="yearly">Yearly</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={6} md={2}>
            <TextField
              type="date"
              label="From"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          <Grid item xs={12} sm={6} md={2}>
            <TextField
              type="date"
              label="To"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          <Grid item xs={12} md={2} sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              size="small"
              fullWidth
              onClick={() => handleExport('PDF')}
            >
              PDF
            </Button>
            <Button
              variant="outlined"
              startIcon={<PrintIcon />}
              size="small"
              fullWidth
              onClick={handlePrint}
            >
              Print
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Key Metrics */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Total Sales
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
                ₹14,65,000
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <TrendingUpIcon sx={{ fontSize: '1rem', color: theme.palette.success.main }} />
                <Typography variant="caption" sx={{ color: theme.palette.success.main }}>
                  +12.5% from last month
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Total Collection
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1, color: theme.palette.success.main }}>
                ₹13,45,000
              </Typography>
              <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                91.8% of total sales
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Total Expenses
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1, color: theme.palette.warning.main }}>
                ₹3,99,000
              </Typography>
              <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                27.2% of sales
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: `linear-gradient(135deg, ${theme.palette.success.main} 0%, ${theme.palette.success.light} 100%)`, color: '#fff' }}>
            <CardContent>
              <Typography gutterBottom sx={{ opacity: 0.9 }}>
                Net Profit
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
                ₹9,66,000
              </Typography>
              <Typography variant="caption" sx={{ opacity: 0.8 }}>
                65.9% profit margin
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Sales Trend Chart */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
          Sales & Collection Trend
        </Typography>
        <ResponsiveContainer width="100%" height={isMobile ? 250 : 350}>
          <LineChart data={SALES_DATA}>
            <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
            <XAxis dataKey="month" tick={{ fill: theme.palette.text.secondary }} />
            <YAxis tick={{ fill: theme.palette.text.secondary }} />
            <Tooltip />
            <Legend />
            <Line
              type="monotone"
              dataKey="sales"
              stroke={CHART_COLORS.primary}
              strokeWidth={2}
              dot={{ fill: CHART_COLORS.primary, r: 4 }}
              name="Sales"
            />
            <Line
              type="monotone"
              dataKey="collection"
              stroke={CHART_COLORS.success}
              strokeWidth={2}
              dot={{ fill: CHART_COLORS.success, r: 4 }}
              name="Collection"
            />
            <Line
              type="monotone"
              dataKey="expenses"
              stroke={CHART_COLORS.warning}
              strokeWidth={2}
              dot={{ fill: CHART_COLORS.warning, r: 4 }}
              name="Expenses"
            />
          </LineChart>
        </ResponsiveContainer>
      </Paper>

      {/* Charts Grid */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {/* Quality Distribution */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Product Quality Distribution
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={QUALITY_DATA}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}%`}
                >
                  {QUALITY_DATA.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* Product Sales Distribution */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Sales by Product
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={PRODUCT_SALES}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                <XAxis dataKey="product" tick={{ fill: theme.palette.text.secondary }} />
                <YAxis tick={{ fill: theme.palette.text.secondary }} />
                <Tooltip />
                <Bar dataKey="value" fill={CHART_COLORS.primary} name="Sales" />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>

      {/* Performance & Payment Status */}
      <Grid container spacing={3}>
        {/* Department Performance */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Department Performance
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={DEPARTMENT_PERFORMANCE}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                <XAxis dataKey="department" tick={{ fill: theme.palette.text.secondary }} />
                <YAxis tick={{ fill: theme.palette.text.secondary }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="efficiency" fill={CHART_COLORS.primary} name="Efficiency %" />
                <Bar dataKey="target" fill={CHART_COLORS.success} name="Target %" />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* Payment Status */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Payment Status
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={PAYMENT_STATUS}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}%`}
                >
                  {PAYMENT_STATUS.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default ReportsPage;
