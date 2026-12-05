# Frontend Setup & Deployment Guide

## Quick Start

### 1. Installation (5 minutes)

```bash
# Navigate to frontend directory
cd frontend

# Install all dependencies
npm install

# This will install:
# - React 18.2.0 and React Router v6
# - Material-UI (MUI) v5.14.0 with icons
# - React Hook Form + Yup for validation
# - Recharts for data visualization
# - Axios for API communication
# - Notistack for notifications
# - And all other dependencies
```

### 2. Environment Setup (2 minutes)

```bash
# Copy example environment file
cp .env.example .env

# Edit .env and configure:
REACT_APP_API_URL=http://localhost:8080/api
REACT_APP_JWT_TOKEN_NAME=authToken
```

### 3. Start Development Server (1 minute)

```bash
# Start the app on http://localhost:3000
npm start

# The app will auto-reload on file changes
```

## Project Structure Overview

```
frontend/
├── public/
│   └── index.html                    # HTML entry point
├── src/
│   ├── components/
│   │   └── Layout.js                # AdminLTE-style layout with sidebar
│   │
│   ├── contexts/
│   │   └── AuthContext.js           # Authentication state (Context API)
│   │
│   ├── pages/                       # All module pages
│   │   ├── LoginPage.js             # Authentication
│   │   ├── DashboardPage.js         # Dashboard with KPIs
│   │   ├── CustomersPage.js         # Customer CRUD
│   │   ├── EmployeesPage.js         # Employee CRUD
│   │   ├── ProductsPage.js          # Product CRUD
│   │   ├── OrdersPage.js            # Order management
│   │   ├── InventoryPage.js         # Stock tracking
│   │   ├── ProductionPage.js        # Production batches
│   │   ├── DispatchPage.js          # Shipment tracking
│   │   ├── ReportsPage.js           # Analytics & charts
│   │   └── ProfilePage.js           # User settings
│   │
│   ├── services/
│   │   └── api.js                   # Axios API client with JWT interceptors
│   │
│   ├── theme/
│   │   └── theme.js                 # MUI theme (AdminLTE inspired)
│   │
│   ├── App.js                       # Main app with routing
│   ├── index.js                     # React entry point
│   ├── index.css                    # Global styles
│   └── reportWebVitals.js           # Performance metrics
│
├── .env.example                     # Environment variables template
├── .gitignore                       # Git ignore patterns
├── package.json                     # Dependencies & scripts
├── package-lock.json                # Locked versions
└── README.md                        # Complete documentation
```

## Features Implementation Details

### 1. Authentication (AuthContext.js)
- JWT token-based authentication
- Auto-login on app load if token exists
- Role and permission checking
- Automatic logout on token expiration

### 2. Layout (Layout.js)
- Fixed AppBar with logo and user menu
- Responsive sidebar (permanent on desktop, temporary on mobile)
- AdminLTE design patterns with dark colors
- Filtered menu items by user entitlements
- User profile dropdown with logout

### 3. Forms (All pages)
- React Hook Form for state management
- Yup for schema validation
- Real-time validation feedback
- Support for various input types
- Grid-based responsive layouts

### 4. Data Tables (All list pages)
- MUI DataGrid for data display
- Pagination with configurable sizes
- Column sorting and filtering
- Custom cell rendering
- Inline action buttons
- Responsive density modes

### 5. Charts & Visualizations (Dashboard, Reports, Production)
- Line charts for trends
- Bar charts for comparisons
- Pie charts for distributions
- Responsive containers
- Tooltips and legends
- Color-coded by theme

### 6. Notifications (Notistack)
- Toast notifications for user feedback
- Success, error, warning, info variants
- Auto-dismiss after 5 seconds
- Stacked display at bottom-right
- Integration with all CRUD operations

## Available Pages & Routes

| Route | Component | Features |
|-------|-----------|----------|
| `/login` | LoginPage | JWT authentication, demo credentials |
| `/dashboard` | DashboardPage | KPI cards, sales trends, quality distribution |
| `/customers` | CustomersPage | CRUD, search, data table, forms |
| `/employees` | EmployeesPage | CRUD, department/designation select |
| `/products` | ProductsPage | CRUD, categories, pricing |
| `/orders` | OrdersPage | CRUD, status tracking, customer linking |
| `/inventory` | InventoryPage | Stock tracking, warehouse locations, low stock alerts |
| `/production` | ProductionPage | Batch management, efficiency metrics, trends |
| `/dispatch` | DispatchPage | Shipment tracking, vehicle & driver info, status |
| `/reports` | ReportsPage | Sales trends, quality distribution, department performance |
| `/profile` | ProfilePage | User info editing, password change |
| `/settings` | SettingsPage | System configuration, notification preferences |

## API Integration Guide

### Authentication Flow

```javascript
// Login
POST /api/auth/login
{
  "username": "admin",
  "password": "password123"
}

// Response
{
  "token": "eyJhbGc...",
  "user": {
    "id": "1",
    "name": "Admin User",
    "roles": ["ADMIN"],
    "entitlements": ["DASHBOARD_VIEW", ...]
  }
}

// All subsequent requests include:
Authorization: Bearer {token}
```

### API Endpoints Structure

```
/api/
├── /auth/
│   ├── POST /login
│   └── POST /logout
├── /customers/
│   ├── GET / (with pagination)
│   ├── GET /{id}
│   ├── POST /
│   ├── PUT /{id}
│   └── DELETE /{id}
├── /employees/
│   ├── GET /
│   ├── POST /
│   ├── PUT /{id}
│   └── DELETE /{id}
├── /products/
├── /orders/
├── /inventory/
├── /production/
├── /dispatch/
└── /reports/
    ├── GET /sales (date range)
    ├── GET /inventory
    ├── GET /production
    ├── GET /quality
    └── GET /payment-status
```

## Responsive Breakpoints

```javascript
// Mobile (xs): 0px - 599px
// Small tablet (sm): 600px - 959px
// Desktop (md): 960px - 1279px
// Large desktop (lg): 1280px - 1919px
// Extra large (xl): 1920px+

// Usage in components:
const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
const isTablet = useMediaQuery(theme.breakpoints.down('md'));
```

## State Management Strategy

### Context API (Authentication)
- Centralized auth state
- User roles and permissions
- Token lifecycle management
- No prop drilling required

### Local State (Component Level)
- Form data with React Hook Form
- Dialog open/close states
- Pagination and search
- Loading and error states

### Query Parameters (Routing)
- Search filters
- Pagination state
- Date ranges
- Sort order

## Form Validation Examples

### Customer Form
```javascript
const schema = yup.object({
  customerCode: yup.string().required('Code required').max(50),
  name: yup.string().required('Name required').max(200),
  mobile: yup.string().required('Mobile required').max(20),
  email: yup.string().email('Invalid email'),
  gstin: yup.string().max(15),
  creditLimit: yup.number().min(0),
});
```

### Product Form
```javascript
const schema = yup.object({
  productCode: yup.string().required().max(50),
  name: yup.string().required().max(200),
  unitPrice: yup.number().positive().required(),
  costPrice: yup.number().positive().required(),
  quantity: yup.number().min(0),
  gstPercentage: yup.number().min(0).max(100),
});
```

## Testing Checklist

### Functionality
- [ ] Login with credentials
- [ ] Auto-logout on token expiration
- [ ] Create/Read/Update/Delete operations
- [ ] Search and filter functionality
- [ ] Form validation messages
- [ ] Permission-based UI hiding

### Responsive Design
- [ ] Mobile (320px width)
- [ ] Tablet (600px width)
- [ ] Desktop (960px width)
- [ ] Large desktop (1920px width)
- [ ] Drawer collapses on mobile
- [ ] Tables become compact on mobile
- [ ] Forms stack vertically on mobile

### Performance
- [ ] Page load time < 3 seconds
- [ ] Smooth scrolling
- [ ] No console errors
- [ ] Images optimized
- [ ] No memory leaks

### Notifications
- [ ] Success after create/update
- [ ] Error messages display
- [ ] Warning for destructive actions
- [ ] Auto-dismiss after 5 seconds

## Deployment Checklist

### Before Production
- [ ] Update API URL in .env to production
- [ ] Enable HTTPS
- [ ] Test all forms and validations
- [ ] Verify all API endpoints
- [ ] Check responsive design
- [ ] Test authentication flow
- [ ] Verify permissions and entitlements
- [ ] Test file uploads (if applicable)
- [ ] Check error handling
- [ ] Performance testing

### Build & Deploy
```bash
# Build production bundle
npm run build

# Bundle size should be < 500KB (gzipped)
# Output in 'build/' directory

# Deploy to web server:
# 1. Copy build/* to web server root
# 2. Configure server to serve index.html for all routes
# 3. Set appropriate cache headers
# 4. Enable gzip compression
# 5. Configure CORS if backend is separate domain
```

### Server Configuration (Nginx)

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    root /var/www/brick-kiln-ui/build;
    index index.html;
    
    # SPA routing
    location / {
        try_files $uri /index.html;
    }
    
    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # API proxy (optional)
    location /api/ {
        proxy_pass http://localhost:8080/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## Troubleshooting

### Issue: White screen after login
**Solution**: Check browser console for errors, verify API URL in .env

### Issue: "Cannot GET" after page refresh
**Solution**: Configure server to serve index.html for all routes

### Issue: CORS errors
**Solution**: Configure backend CORS headers or use API proxy

### Issue: DataGrid showing empty
**Solution**: Verify API response has `id` field in data, check network tab

### Issue: Form validation not working
**Solution**: Ensure field names match schema, check Yup version compatibility

### Issue: Responsive layout broken
**Solution**: Test with browser dev tools device emulation, check useMediaQuery

## Performance Tips

1. **Code Splitting**: Implement React.lazy() for page components
2. **Image Optimization**: Use next-image or similar for images
3. **Bundle Analysis**: Run `npm run build --analyze`
4. **Caching**: Implement service worker for offline support
5. **API Optimization**: Use pagination for large datasets
6. **Memoization**: Use React.memo() for expensive components

## Security Best Practices

1. **HTTPS**: Always use HTTPS in production
2. **Token Storage**: Consider using httpOnly cookies (backend configured)
3. **Input Validation**: Validate all user inputs with Yup
4. **API Security**: Implement rate limiting on backend
5. **CORS**: Configure CORS properly on backend
6. **Dependencies**: Keep npm packages updated
7. **Secrets**: Never commit .env with real secrets

## Support & Resources

- **React Docs**: https://react.dev
- **Material-UI**: https://mui.com
- **React Router**: https://reactrouter.com
- **React Hook Form**: https://react-hook-form.com
- **Yup Validation**: https://github.com/jquense/yup
- **Recharts**: https://recharts.org
- **Axios**: https://axios-http.com

## Version Information

- **React**: 18.2.0
- **React Router**: 6.0+
- **Material-UI**: 5.14.0
- **Node.js**: 16+ recommended
- **npm**: 7+ recommended

## Next Steps

1. ✅ Frontend setup complete
2. Verify backend API is running on http://localhost:8080
3. Test login with backend credentials
4. Test each module's CRUD operations
5. Verify responsive design on different devices
6. Configure production environment variables
7. Build and deploy to production server

---

**Last Updated**: September 27, 2026
**Frontend Version**: 1.0.0
**Status**: Production Ready ✅
