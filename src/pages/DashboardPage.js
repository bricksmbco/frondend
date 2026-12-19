import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  useTheme,
  Skeleton,
  Container,
  Paper,
} from '@mui/material';
import {
  LineChart,
  Line,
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
  TrendingUp as TrendingUpIcon,
  Dashboard as DashboardIcon,
  ShoppingCart as OrderIcon,
  LocalShipping as DispatchIcon,
  Inventory as InventoryIcon,
  AttachMoney as MoneyIcon,
} from '@mui/icons-material';

// Sample Dashboard Data - Using theme-aware color palette
const KPI_DATA = [
  {
    title: "Today's Sales",
    value: '₹245,000',
    change: '+12.5%',
    positive: true,
    icon: <OrderIcon />,
    color: 'primary',
  },
  {
    title: 'Collection',
    value: '₹189,000',
    change: '+8.2%',
    positive: true,
    icon: <MoneyIcon />,
    color: 'success',
  },
  {
    title: 'Dispatch',
    value: '42 Units',
    change: '+5.1%',
    positive: true,
    icon: <DispatchIcon />,
    color: 'info',
  },
  {
    title: 'Inventory Stock',
    value: '1.2M Bricks',
    change: '-2.3%',
    positive: false,
    icon: <InventoryIcon />,
    color: 'warning',
  },
];

const SALES_TREND = [
  { month: 'Jan', sales: 65000, collection: 55000 },
  { month: 'Feb', sales: 78000, collection: 62000 },
  { month: 'Mar', sales: 92000, collection: 78000 },
  { month: 'Apr', sales: 110000, collection: 95000 },
  { month: 'May', sales: 125000, collection: 110000 },
  { month: 'Jun', sales: 145000, collection: 130000 },
];

const QUALITY_DISTRIBUTION = [
  { name: 'Quality 1', value: 45, fill: '#10b981' },
  { name: 'Quality 2', value: 30, fill: '#3b82f6' },
  { name: 'Quality 3', value: 20, fill: '#f59e0b' },
  { name: 'Broken', value: 5, fill: '#ef4444' },
];

const KPI_CARD = ({ title, value, change, positive, icon, color, theme }) => {
  const palette = {
    primary: { main: theme.palette.primary.main, light: theme.palette.primary.light, dark: theme.palette.primary.dark },
    success: { main: theme.palette.success.main, light: theme.palette.success.light, dark: theme.palette.success.dark },
    info: { main: theme.palette.info.main, light: theme.palette.info.light, dark: theme.palette.info.dark },
    warning: { main: theme.palette.warning.main, light: theme.palette.warning.light, dark: theme.palette.warning.dark },
  };
  const c = palette[color] || palette.primary;

  return (
    <Card
      sx={{
        background: `linear-gradient(135deg, ${c.light} 0%, ${c.main} 100%)`,
        color: '#fff',
        position: 'relative',
        overflow: 'hidden',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: -50,
          right: -50,
          width: 120,
          height: 120,
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.1)',
        },
        '&::after': {
          content: '""',
          position: 'absolute',
          bottom: -30,
          left: -30,
          width: 100,
          height: 100,
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.1)',
        },
      }}
    >
      <CardContent sx={{ position: 'relative', zIndex: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Typography variant="body2" sx={{ opacity: 0.9, fontWeight: 500 }}>
            {title}
          </Typography>
          <Box sx={{ fontSize: '2rem', opacity: 0.8 }}>{icon}</Box>
        </Box>

        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          {value}
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <TrendingUpIcon
            sx={{
              fontSize: '1rem',
              mr: 0.5,
              transform: positive ? 'none' : 'scaleY(-1)',
              color: positive ? theme.palette.success.main : theme.palette.error.main,
            }}
          />
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              color: positive ? theme.palette.success.main : theme.palette.error.main,
            }}
          >
            {change} from last month
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
};

export const DashboardPage = () => {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate data loading
    const timer = setTimeout(() => setLoading(false), 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Page Header */}
      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <DashboardIcon sx={{ fontSize: '2rem', color: theme.palette.primary.main }} />
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
              Dashboard
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
              Welcome back! Here's what's happening with your brick business today.
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 4 }}>
        {KPI_DATA.map((kpi, index) => (
          <Grid item xs={12} sm={6} md={3} key={index}>
            {loading ? (
              <Skeleton variant="rectangular" height={180} sx={{ borderRadius: 2 }} />
            ) : (
              <KPI_CARD {...kpi} theme={theme} />
            )}
          </Grid>
        ))}
      </Grid>

      {/* Charts Section */}
      <Grid container spacing={3}>
        {/* Sales Trend Chart */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Sales & Collection Trend
            </Typography>
            {loading ? (
              <Skeleton variant="rectangular" height={300} />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={SALES_TREND}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="sales"
                    stroke={theme.palette.primary.main}
                    strokeWidth={2}
                    dot={{ fill: theme.palette.primary.main, r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="collection"
                    stroke={theme.palette.success.main}
                    strokeWidth={2}
                    dot={{ fill: theme.palette.success.main, r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Paper>
        </Grid>

        {/* Quality Distribution */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Quality-wise Inventory
            </Typography>
            {loading ? (
              <Skeleton variant="rectangular" height={300} />
            ) : (
              <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={QUALITY_DISTRIBUTION}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    >
                      {QUALITY_DISTRIBUTION.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Quick Stats */}
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Quick Statistics
            </Typography>
            <Grid container spacing={2}>
              {[
                { label: 'Total Customers', value: '1,245' },
                { label: 'Active Orders', value: '42' },
                { label: 'Outstanding', value: '₹890,000' },
                { label: 'Profit (This Month)', value: '₹245,000' },
              ].map((stat, index) => (
                <Grid item xs={12} sm={6} md={3} key={index}>
                  {loading ? (
                    <Skeleton variant="rectangular" height={80} />
                  ) : (
                    <Box
                      sx={{
                        p: 2,
                        bgcolor: theme.palette.background.default,
                        borderRadius: 1,
                        textAlign: 'center',
                      }}
                    >
                      <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mb: 0.5 }}>
                        {stat.label}
                      </Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {stat.value}
                      </Typography>
                    </Box>
                  )}
                </Grid>
              ))}
            </Grid>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default DashboardPage;
