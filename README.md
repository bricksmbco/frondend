# Brick Kiln Management System - Frontend

A professional-grade React application for managing brick kiln operations with Material-UI (MUI) and AdminLTE design patterns.

## Features

### Core Modules
- **Dashboard**: Real-time KPIs, sales trends, inventory overview
- **Customers**: Customer management with contact and credit limit tracking
- **Employees**: Staff management with department and role assignment
- **Products**: Product catalog with pricing and inventory tracking
- **Orders**: Order management with customer tracking and status monitoring
- **Inventory**: Stock management with warehouse locations and batch tracking
- **Production**: Production batch management with efficiency tracking
- **Dispatch**: Shipment tracking with vehicle and driver information
- **Reports**: Comprehensive analytics and business insights
- **Profile**: User profile management and password change
- **Settings**: Application configuration and notification preferences

### Technical Features
- Responsive Design: Fully responsive across mobile (xs), tablet (sm), desktop (md-xl)
- Authentication: JWT-based auth with automatic token refresh
- State Management: React Context API for centralized auth and user state
- Form Validation: React Hook Form + Yup for robust form validation
- Data Tables: MUI DataGrid with pagination, sorting, and filtering
- Data Visualization: Recharts for interactive charts and graphs
- Notifications: Notistack for toast notifications
- Theme System: Material-UI theme with dark colors and gradient cards

## Tech Stack

- **React**: 18.2.0
- **React Router**: v6 for client-side routing
- **Material-UI**: v5.14.0 (MUI) for UI components
- **React Hook Form**: Form state management
- **Yup**: Schema validation
- **Recharts**: Data visualization
- **Axios**: HTTP client with interceptors
- **Notistack**: Toast notifications
- **JWT Decode**: JWT token decoding

## Project Structure

```
frontend/
├── public/
│   └── index.html
├── src/
│   ├── components/
│   │   └── Layout.js              # Main layout with sidebar & navbar
│   ├── contexts/
│   │   └── AuthContext.js         # Authentication state management
│   ├── pages/
│   │   ├── LoginPage.js           # Login form
│   │   ├── DashboardPage.js       # Dashboard with KPIs & charts
│   │   ├── CustomersPage.js       # Customer management
│   │   ├── EmployeesPage.js       # Employee management
│   │   ├── ProductsPage.js        # Product catalog
│   │   ├── OrdersPage.js          # Order management
│   │   ├── InventoryPage.js       # Inventory tracking
│   │   ├── ProductionPage.js      # Production monitoring
│   │   ├── DispatchPage.js        # Shipment tracking
│   │   ├── ReportsPage.js         # Analytics & reports
│   │   └── ProfilePage.js         # Profile & settings
│   ├── services/
│   │   └── api.js                 # API client with interceptors
│   ├── theme/
│   │   └── theme.js               # MUI theme configuration
│   ├── App.js                     # Main app component with routing
│   └── index.js                   # React entry point
├── package.json
└── README.md
```

## Installation

### Prerequisites
- Node.js 16+ 
- npm or yarn

### Setup Steps

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Create .env file (optional, for API configuration)
# REACT_APP_API_URL=http://localhost:8080/api
# REACT_APP_JWT_TOKEN_NAME=authToken

# Start development server
npm start

# The app will open at http://localhost:3000
```

## Available Scripts

```bash
# Start development server
npm start

# Build for production
npm run build

# Run tests (if configured)
npm test

# Eject configuration (one-way operation, not recommended)
npm run eject
```

## Authentication Flow

1. **Login**: User enters credentials on `/login` page
2. **Token Storage**: JWT token stored in localStorage
3. **Auto-login**: On app load, token is retrieved and user is auto-authenticated
4. **Protected Routes**: Routes wrapped with `ProtectedRoute` component
5. **Token Refresh**: Axios interceptors automatically attach token to requests
6. **401 Handling**: Automatic redirect to login on token expiration

## API Integration

### Base Configuration
- Base URL: `http://localhost:8080/api`
- Authentication: JWT Bearer token in Authorization header
- Content-Type: application/json

### API Service (`src/services/api.js`)

The API service provides methods organized by module:

```javascript
// Authentication
authApi.login(username, password)
authApi.logout()

// Customers
customerApi.getAll(page, size, search)
customerApi.getById(id)
customerApi.create(data)
customerApi.update(id, data)
customerApi.delete(id)

// Similar methods available for:
// - employeeApi
// - productApi
// - orderApi
// - inventoryApi
// - productionApi
// - dispatchApi
// - reportApi
```

## State Management

### AuthContext
Centralized authentication state with:
- `isAuthenticated`: Current auth status
- `user`: Current user object with roles and permissions
- `login()`: Login function
- `logout()`: Logout function
- `hasRole()`: Check user role
- `hasEntitlement()`: Check specific permission

```javascript
const { user, isAuthenticated, hasEntitlement } = useAuth();

// Check permission before rendering
if (!hasEntitlement('CUSTOMER_CREATE')) {
  // Hide create button
}
```

## Form Validation

Forms use React Hook Form + Yup for validation:

```javascript
const schema = yup.object({
  email: yup.string().email('Invalid email').required('Email is required'),
  password: yup.string().min(6, 'Min 6 characters').required(),
});

const { control, handleSubmit, formState: { errors } } = useForm({
  resolver: yupResolver(schema),
});
```

## Responsive Design

Uses MUI's `useMediaQuery` hook with theme breakpoints:

```javascript
const theme = useTheme();
const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
const isTablet = useMediaQuery(theme.breakpoints.down('md'));

// Conditional rendering based on screen size
{isMobile && <MobileLayout />}
{!isMobile && <DesktopLayout />}
```

### Breakpoints
- **xs**: 0px - extra small (mobile)
- **sm**: 600px - small (mobile-landscape/tablet)
- **md**: 960px - medium (tablet)
- **lg**: 1280px - large (desktop)
- **xl**: 1920px - extra large (desktop)

## Theme Configuration

The theme (`src/theme/theme.js`) provides:
- **Primary Color**: #1f2937 (dark gray)
- **Secondary Color**: #3b82f6 (blue)
- **Success**: #10b981 (green)
- **Warning**: #f59e0b (amber)
- **Error**: #ef4444 (red)
- **Info**: #0ea5e9 (cyan)

Customize in `src/theme/theme.js`:

```javascript
const theme = createTheme({
  palette: {
    primary: { main: '#1f2937' },
    secondary: { main: '#3b82f6' },
  },
});
```

## Data Tables (DataGrid)

MUI DataGrid is used for all list views:

```javascript
<DataGrid
  rows={data}
  columns={columns}
  paginationModel={paginationModel}
  onPaginationModelChange={setPaginationModel}
  pageSizeOptions={[5, 10, 25]}
  loading={loading}
  disableColumnMenu
  density={isMobile ? 'compact' : 'standard'}
/>
```

Features:
- Pagination with configurable page sizes
- Column sorting
- Compact/standard density modes
- Custom cell rendering
- Loading states

## Notifications

Use Notistack for toast notifications:

```javascript
import { useSnackbar } from 'notistack';

const { enqueueSnackbar } = useSnackbar();

enqueueSnackbar('Success message', { variant: 'success' });
enqueueSnackbar('Error message', { variant: 'error' });
enqueueSnackbar('Info message', { variant: 'info' });
enqueueSnackbar('Warning message', { variant: 'warning' });
```

## Development Tips

### Adding a New Page
1. Create new file in `src/pages/`
2. Export component as `export const PageName = () => { ... }`
3. Import in `App.js`
4. Add route with `ProtectedRoute` wrapper
5. Add menu item to `Layout.js`

### Adding a New API Module
1. Add methods to `src/services/api.js`
2. Organize under logical grouping (e.g., `customerApi.getAll()`)
3. Use consistent naming: `getAll()`, `getById()`, `create()`, `update()`, `delete()`

### Styling Components
Use MUI's `sx` prop for inline styling:

```javascript
<Box sx={{ 
  p: 2, 
  bgcolor: 'primary.main',
  borderRadius: 1,
  '&:hover': { opacity: 0.8 }
}}>
  Content
</Box>
```

## Permissions/Entitlements

Check permissions before rendering components:

```javascript
// Available entitlements:
DASHBOARD_VIEW, CUSTOMER_VIEW, CUSTOMER_CREATE, CUSTOMER_UPDATE, CUSTOMER_DELETE
EMPLOYEE_VIEW, EMPLOYEE_CREATE, EMPLOYEE_UPDATE, EMPLOYEE_DELETE
PRODUCT_VIEW, PRODUCT_CREATE, PRODUCT_UPDATE, PRODUCT_DELETE
ORDER_VIEW, ORDER_CREATE, ORDER_UPDATE, ORDER_DELETE
INVENTORY_VIEW, INVENTORY_CREATE, INVENTORY_UPDATE, INVENTORY_DELETE
PRODUCTION_VIEW, PRODUCTION_CREATE, PRODUCTION_UPDATE, PRODUCTION_DELETE
DISPATCH_VIEW, DISPATCH_CREATE, DISPATCH_UPDATE, DISPATCH_DELETE
REPORT_VIEW
```

## Building for Production

```bash
# Create optimized production build
npm run build

# Build artifacts will be in 'build/' directory
# Deploy contents to web server (nginx, Apache, etc.)
```

### Production Considerations
- Update `REACT_APP_API_URL` environment variable to production API
- Enable HTTPS
- Configure CORS on backend
- Set secure JWT cookie options
- Enable caching headers for static assets
- Consider CDN for assets

## Troubleshooting

### Login Issues
- Clear localStorage: `localStorage.clear()`
- Check network tab for API errors
- Verify backend is running

### Form Validation Not Working
- Ensure Yup schema matches form field names
- Check console for validation errors
- Verify useForm defaultValues

### DataGrid Empty
- Check API response structure
- Ensure `id` field exists in row data
- Verify columns configuration

### Responsive Layout Breaking
- Use `useMediaQuery` hook correctly
- Test breakpoints in browser dev tools
- Check z-index issues with drawer overlay

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Performance Optimization

- Code splitting with React.lazy()
- Memoization with React.memo()
- useCallback for event handlers
- useMemo for expensive computations
- Lazy loading images with next-image
- Bundle analysis with `npm run build --analyze`

## Security Best Practices

- Store JWT in httpOnly cookies (when backend configured)
- Use HTTPS in production
- Implement CSRF protection
- Validate all user inputs
- Sanitize API responses
- Use Content Security Policy headers
- Keep dependencies updated

## Support & Documentation

- React: https://react.dev
- Material-UI: https://mui.com
- React Router: https://reactrouter.com
- React Hook Form: https://react-hook-form.com
- Yup: https://github.com/jquense/yup
- Recharts: https://recharts.org

## License

This project is part of the Brick Kiln Management System.

## Version

Frontend Version: 1.0.0
Last Updated: September 27, 2026
#   f r o n d e n d  
 