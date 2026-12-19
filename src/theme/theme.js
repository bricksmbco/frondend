import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    primary: {
      main: '#1f2937',
      light: '#374151',
      dark: '#111827',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#3b82f6',
      light: '#60a5fa',
      dark: '#1d4ed8',
      contrastText: '#ffffff',
    },
    success: {
      main: '#10b981',
      light: '#34d399',
      dark: '#059669',
    },
    warning: {
      main: '#f59e0b',
      light: '#fbbf24',
      dark: '#d97706',
    },
    error: {
      main: '#ef4444',
      light: '#f87171',
      dark: '#dc2626',
    },
    info: {
      main: '#0ea5e9',
      light: '#38bdf8',
      dark: '#0284c7',
    },
    background: {
      default: '#f3f4f6',
      paper: '#ffffff',
    },
    text: {
      primary: '#111827',
      secondary: '#6b7280',
      disabled: '#9ca3af',
    },
    divider: '#e5e7eb',
    action: {
      active: '#111827',
      hover: 'rgba(17, 24, 39, 0.08)',
      selected: 'rgba(17, 24, 39, 0.16)',
      disabled: '#9ca3af',
      disabledBackground: 'rgba(17, 24, 39, 0.12)',
    },
  },
  typography: {
    fontFamily: '"Segoe UI", "Roboto", "Oxygen", "Ubuntu", "Cantarell", sans-serif',
    h1: {
      fontSize: '2.5rem',
      fontWeight: 700,
      lineHeight: 1.2,
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 700,
      lineHeight: 1.3,
    },
    h3: {
      fontSize: '1.75rem',
      fontWeight: 600,
      lineHeight: 1.4,
    },
    h4: {
      fontSize: '1.5rem',
      fontWeight: 600,
      lineHeight: 1.4,
    },
    h5: {
      fontSize: '1.25rem',
      fontWeight: 600,
    },
    h6: {
      fontSize: '1rem',
      fontWeight: 600,
    },
    body1: {
      fontSize: '1rem',
      lineHeight: 1.5,
    },
    body2: {
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          borderRadius: 8,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)',
          '&:hover': {
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
          },
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        variant: 'outlined',
      },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
          },
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        },
      },
    },
    MuiIcon: {
      defaultProps: {
        // Centralized icon color tokens. Consume via sx={{ color: 'icon.<token>' }}.
        // Example: sx={{ color: 'text.secondary' }} renders this.secondary below.
      },
      styleOverrides: {
        root: {
          '&:hover': {
            backgroundColor: (theme) => theme.palette.action.hover,
          },
          '&.Mui-disabled': {
            color: (theme) => theme.palette.action.disabled,
          },
        },
      },
    },
    MuiIconButton: {
      defaultProps: {
        size: 'medium',
      },
    },
  },
});

export const ICON_COLORS = {
  // Status / semantic colors used across modules
  status: {
    created: 'text.secondary',
    confirmed: 'info.main',
    partiallyPaid: 'warning.main',
    paid: 'primary.main',
    dispatched: 'secondary.main',
    delivered: 'success.main',
    completed: 'success.main',
    cancelled: 'error.main',
    inactive: 'text.secondary',
    active: 'success.main',
    lowStock: 'warning.main',
    outOfStock: 'error.main',
    inStock: 'success.main',
    planned: 'text.secondary',
    loading: 'warning.main',
  },
  // Action icon colors
  action: {
    default: 'text.secondary',
    primary: 'primary.main',
    destructive: 'error.main',
    navigate: 'primary.main',
    highlight: 'secondary.main',
  },
};

export default theme;
