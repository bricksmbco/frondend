import React, { useState } from 'react';
import {
  Box,
  AppBar,
  Drawer,
  Toolbar,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Avatar,
  Menu,
  MenuItem,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Close as CloseIcon,
  Dashboard as DashboardIcon,
  People as PeopleIcon,
  ShoppingCart as OrderIcon,
  Inventory as InventoryIcon,
  Factory as ProductionIcon,
  LocalShipping as DispatchIcon,
  Logout as LogoutIcon,
  Settings as SettingsIcon,
  AccountCircle as ProfileIcon,
  DirectionsCar as CoalIcon,
  DirectionsBus as VehicleIcon,
  People as DriverIcon,
  Receipt as ExpenseIcon,
  Home as RentIcon,
  Backup as BackupIcon,
  Payment as PaymentIcon,
  PriceCheck as PriceCheckIcon,
  AttachMoney as MoneyIcon,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const DRAWER_WIDTH = 260;

const menuItems = [
  { label: 'Dashboard', icon: <DashboardIcon />, path: '/dashboard', entitlement: 'DASHBOARD_VIEW' },
  { label: 'Employees', icon: <PeopleIcon />, path: '/employees', entitlement: 'EMPLOYEE_VIEW' },
  { label: 'Users', icon: <PeopleIcon />, path: '/users', entitlement: 'USER_VIEW' },
  { label: 'Roles', icon: <PeopleIcon />, path: '/roles', entitlement: 'ROLE_MANAGE' },
  { label: 'Customers', icon: <PeopleIcon />, path: '/customers', entitlement: 'CUSTOMER_VIEW' },
  { label: 'Products', icon: <InventoryIcon />, path: '/products', entitlement: 'PRODUCT_VIEW' },
  { label: 'Products & Prices', icon: <PriceCheckIcon />, path: '/products/prices', entitlement: 'PRODUCT_VIEW' },
  { label: 'Inventory', icon: <InventoryIcon />, path: '/inventory', entitlement: 'INVENTORY_VIEW' },
  { label: 'Coal', icon: <CoalIcon />, path: '/coal', entitlement: 'COAL_VIEW' },
  { label: 'Expenses', icon: <ExpenseIcon />, path: '/expenses', entitlement: 'EXPENSE_VIEW' },
  { label: 'Rent Records', icon: <RentIcon />, path: '/rent', entitlement: 'EXPENSE_VIEW' },
  { label: 'Suppliers', icon: <PeopleIcon />, path: '/suppliers', entitlement: 'SUPPLIER_VIEW' },
  { label: 'Production', icon: <ProductionIcon />, path: '/production', entitlement: 'PRODUCTION_VIEW' },
  { label: 'Orders', icon: <OrderIcon />, path: '/orders', entitlement: 'ORDER_VIEW' },
  { label: 'Payments', icon: <PaymentIcon />, path: '/payments', entitlement: 'PAYMENT_VIEW' },
  { label: 'Capital Investment', icon: <MoneyIcon />, path: '/capital', entitlement: 'PAYMENT_VIEW' },
  { label: 'Dispatch', icon: <DispatchIcon />, path: '/dispatch', entitlement: 'DISPATCH_VIEW' },
  { label: 'Vehicles', icon: <VehicleIcon />, path: '/vehicles', entitlement: 'VEHICLE_VIEW' },
  { label: 'Drivers', icon: <DriverIcon />, path: '/drivers', entitlement: 'DRIVER_VIEW' },
  { label: 'Reports', icon: <SettingsIcon />, path: '/reports', entitlement: 'REPORT_VIEW' },
  { label: 'Backup & Restore', icon: <BackupIcon />, path: '/backup', entitlement: 'DB_BACKUP' },
];

export const Layout = ({ children }) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, hasEntitlement } = useAuth();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [drawerOpen, setDrawerOpen] = useState(!isMobile);
  const [anchorEl, setAnchorEl] = useState(null);

  const handleDrawerToggle = () => {
    setDrawerOpen(!drawerOpen);
  };

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleNavigate = (path) => {
    navigate(path);
    if (isMobile) {
      setDrawerOpen(false);
    }
  };

  const filterMenuItems = menuItems.filter((item) =>
    hasEntitlement(item.entitlement)
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: theme.palette.background.default }}>
      {/* AppBar */}
      <AppBar
        position="fixed"
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          bgcolor: theme.palette.primary.main,
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        }}
      >
        <Toolbar>
          <IconButton
            edge="start"
            color="inherit"
            aria-label="menu"
            onClick={handleDrawerToggle}
            sx={{ mr: 2 }}
          >
            {drawerOpen ? <CloseIcon /> : <MenuIcon />}
          </IconButton>

          <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center' }}>
            <img
              src="/logo.png"
              alt="Logo"
              style={{ height: 40, marginRight: 12 }}
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
            <Box>
              <Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: theme.palette.primary.contrastText }}>
                Brick Kiln
              </Box>
              <Box sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.7)' }}>
                Management System
              </Box>
            </Box>
          </Box>

          {/* User Menu */}
          <IconButton onClick={handleMenuOpen} sx={{ ml: 2 }}>
            <Avatar
              sx={{
                bgcolor: theme.palette.secondary.main,
                cursor: 'pointer',
                width: 36,
                height: 36,
              }}
            >
              {user?.name?.charAt(0).toUpperCase()}
            </Avatar>
          </IconButton>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleMenuClose}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <MenuItem disabled>
              <ProfileIcon sx={{ mr: 1 }} />
              {user?.name}
            </MenuItem>
            <Divider />
            <MenuItem onClick={() => navigate('/profile')}>
              <ProfileIcon sx={{ mr: 1 }} />
              Profile
            </MenuItem>
            <MenuItem onClick={() => navigate('/settings')}>
              <SettingsIcon sx={{ mr: 1 }} />
              Settings
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout}>
              <LogoutIcon sx={{ mr: 1 }} />
              Logout
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* Sidebar Drawer */}
      <Drawer
        variant={isMobile ? 'temporary' : 'permanent'}
        open={drawerOpen}
        onClose={handleDrawerToggle}
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: DRAWER_WIDTH,
            boxSizing: 'border-box',
            bgcolor: theme.palette.primary.light,
            color: '#fff',
            marginTop: '64px',
            height: 'calc(100vh - 64px)',
            overflowY: 'auto',
            '&::-webkit-scrollbar': {
              width: '8px',
            },
            '&::-webkit-scrollbar-track': {
              background: 'transparent',
            },
            '&::-webkit-scrollbar-thumb': {
              background: 'rgba(255,255,255,0.2)',
              borderRadius: '4px',
              '&:hover': {
                background: 'rgba(255,255,255,0.3)',
              },
            },
          },
        }}
      >
        <List>
          {filterMenuItems.map((item, index) => (
            <ListItem
              button
              key={index}
              onClick={() => handleNavigate(item.path)}
              selected={location.pathname.startsWith(item.path)}
              sx={{
                py: 1.5,
                px: 2,
                color: location.pathname.startsWith(item.path) ? theme.palette.secondary.light : '#fff',
                bgcolor: location.pathname.startsWith(item.path)
                  ? 'rgba(255,255,255,0.1)'
                  : 'transparent',
                '&:hover': {
                  bgcolor: 'rgba(255,255,255,0.15)',
                },
                transition: 'all 0.2s ease',
                borderLeft: location.pathname.startsWith(item.path)
                  ? `4px solid ${theme.palette.secondary.light}`
                  : '4px solid transparent',
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 40,
                  color: location.pathname.startsWith(item.path)
                    ? theme.palette.secondary.light
                    : 'rgba(255,255,255,0.9)',
                  '&:hover': {
                    color: 'rgba(255,255,255,1)',
                  },
                }}
              >
                {item.icon}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{
                  fontSize: '0.95rem',
                  fontWeight: 500,
                }}
              />
            </ListItem>
          ))}
        </List>

        <Divider sx={{ bgcolor: 'rgba(255,255,255,0.1)', my: 2 }} />

        <Box sx={{ px: 2, py: 1 }}>
          <Box sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)', mb: 1 }}>
            ROLES
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {user?.roles?.map((role) => (
              <Box
                key={role}
                sx={{
                  fontSize: '0.7rem',
                  bgcolor: theme.palette.secondary.main,
                  color: '#fff',
                  px: 1,
                  py: 0.5,
                  borderRadius: 1,
                }}
              >
                {role.replace('ROLE_', '')}
              </Box>
            ))}
          </Box>
        </Box>
      </Drawer>

      {/* Main Content */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 1, sm: 2, md: 3 },
          width: '100%',
          marginTop: '64px',
          overflowX: 'hidden',
        }}
      >
        {children}
      </Box>
    </Box>
  );
};

export default Layout;
