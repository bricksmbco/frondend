import axios from 'axios';


const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8082/api';
// Render's free tier sleeps; give the first request enough time to wake the service.
const API_TIMEOUT = parseInt(process.env.REACT_APP_API_TIMEOUT || '30000', 10);

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
});

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle 401 responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const authApi = {
  login: (username, password) =>
    api.post('/auth/login', { username, password }),
  getCurrentUser: () => api.get('/auth/me'),
};

// Employee APIs
export const employeeApi = {
  create: (data) => api.post('/employees', data),
  getAll: (page = 0, size = 20, search = '') =>
    api.get('/employees', { params: { page, size, search } }),
  getById: (id) => api.get(`/employees/${id}`),
  update: (id, data) => api.put(`/employees/${id}`, data),
  activate: (id) => api.patch(`/employees/${id}/activate`),
  deactivate: (id) => api.patch(`/employees/${id}/deactivate`),
  addSkills: (id, skills) => api.post(`/employees/${id}/skills`, { skills }),
};

// User Account APIs (login credentials, tied 1:1 to an employee)
export const userApi = {
  create: (data) => api.post('/users', data),
  getAll: (page = 0, size = 20) => api.get('/users', { params: { page, size } }),
  getById: (id) => api.get(`/users/${id}`),
  enable: (id) => api.patch(`/users/${id}/enable`),
  disable: (id) => api.patch(`/users/${id}/disable`),
  assignRoles: (id, roleNames) => api.post(`/users/${id}/roles`, { roleNames }),
  changePassword: (id, data) => api.post(`/users/${id}/change-password`, data),
};

// Role APIs (bundles of entitlements)
export const roleApi = {
  create: (data) => api.post('/roles', data),
  getAll: (page = 0, size = 20) => api.get('/roles', { params: { page, size } }),
  getById: (id) => api.get(`/roles/${id}`),
  update: (id, data) => api.put(`/roles/${id}`, data),
  assignEntitlements: (id, entitlementCodes) =>
    api.post(`/roles/${id}/entitlements`, { entitlementCodes }),
};

// Entitlement catalog (the permission strings a role can be granted)
export const entitlementApi = {
  getAll: (module = '') =>
    api.get('/entitlements', { params: module ? { module } : {} }),
};

// Supplier APIs
export const supplierApi = {
  create: (data) => api.post('/suppliers', data),
  getAll: (page = 0, size = 20, search = '') =>
    api.get('/suppliers', { params: { page, size, search } }),
  getById: (id) => api.get(`/suppliers/${id}`),
  update: (id, data) => api.put(`/suppliers/${id}`, data),
  delete: (id) => api.delete(`/suppliers/${id}`),
  activate: (id) => api.patch(`/suppliers/${id}/activate`),
  deactivate: (id) => api.patch(`/suppliers/${id}/deactivate`),
};

// Customer APIs
export const customerApi = {
  create: (data) => api.post('/customers', data),
  getAll: (page = 0, size = 20, search = '', activeOnly = true) => {
    const params = { page, size, search };
    // Only add 'active' param if activeOnly is explicitly boolean
    if (typeof activeOnly === 'boolean') {
      params.active = activeOnly;
    }
    return api.get('/customers', { params });
  },
  getById: (id) => api.get(`/customers/${id}`),
  update: (id, data) => api.put(`/customers/${id}`, data),
  delete: (id) => api.delete(`/customers/${id}`),
  activate: (id) => api.patch(`/customers/${id}/activate`),
  deactivate: (id) => api.patch(`/customers/${id}/deactivate`),
};

// Product APIs
export const productApi = {
  create: (data) => api.post('/products', data),
  getAll: (params = { activeOnly: true }) => api.get('/products', { params }),
  getById: (id) => api.get(`/products/${id}`),
  getByCode: (code) => api.get(`/products/code/${code}`),
  update: (id, data) => api.put(`/products/${id}`, data),
  activate: (id) => api.patch(`/products/${id}/activate`),
  deactivate: (id) => api.patch(`/products/${id}/deactivate`),
  delete: (id) => api.delete(`/products/${id}`),
  addPrice: (productId, priceData) => api.post(`/products/${productId}/prices`, priceData),
  getPriceHistory: (productId) => api.get(`/products/${productId}/prices`),
  getCurrentPrice: (productId) => api.get(`/products/${productId}/prices/current`),
  getPriceById: (id) => api.get(`/products/prices/${id}`),
  updatePrice: (id, priceData) => api.put(`/products/prices/${id}`, priceData),
  deletePrice: (id) => api.delete(`/products/prices/${id}`),
};

// Order APIs
export const orderApi = {
  create: (data) => api.post('/orders', data),
  getAll: (page = 0, size = 20, search = '') =>
    api.get('/orders', { params: { page, size, search } }),
  getById: (id) => api.get(`/orders/${id}`),
  updateStatus: (id, status) =>
    api.patch(`/orders/${id}/status`, null, { params: { status } }),
  delete: (id) => api.delete(`/orders/${id}`),
};

// Payment APIs
export const paymentApi = {
  create: (data) => api.post('/payments', data),
  getAll: (page = 0, size = 20, search = '') =>
    api.get('/payments', { params: { page, size } }),
  getById: (id) => api.get(`/payments/${id}`),
  update: (id, data) => api.put(`/payments/${id}`, data),
  getCustomerTotal: (customerId) => api.get(`/payments/customer/${customerId}/total`),
  getSupplierPayments: (supplierId, page = 0, size = 20) =>
    api.get(`/payments/supplier/${supplierId}`, { params: { page, size } }),
  getSupplierTotal: (supplierId) => api.get(`/payments/supplier/${supplierId}/total`),
};

// Inventory APIs
export const inventoryApi = {
  getAll: (page = 0, size = 20, search = '') =>
    api.get('/inventory/stocks', { params: { page, size, search } }),
  getStock: () => api.get('/inventory/stocks'),
  getTransactions: (page = 0, size = 20) =>
    api.get('/inventory/transactions', { params: { page, size } }),
  getLocations: () => api.get('/inventory/locations'),
  adjustStock: (productId, locationId, quantityDelta, reason = '') =>
    api.put(`/inventory/stocks/${productId}/location/${locationId}/adjust`, null, {
      params: { quantityDelta, reason }
    }),
  addStock: (productId, locationId, quantityBricks, notes = 'Initial stock') =>
    api.post(`/inventory/stocks/${productId}/location/${locationId}`, null, {
      params: { quantityBricks, notes }
    }),
  update: (id, data) => api.put(`/inventory/stocks/${id}`, data),
  create: (data) => api.post('/inventory/stocks', data),
  delete: (id) => api.delete(`/inventory/stocks/${id}`),
};

// Production APIs
export const productionApi = {
  createBatch: (data) => api.post('/production/batches', data),
  getBatchById: (id) => api.get(`/production/batches/${id}`),
  getAll: (page = 0, size = 20) =>
    api.get('/production/batches', { params: { page, size } }),
  updateStatus: (id, status) =>
    api.patch(`/production/batches/${id}/status`, null, { params: { status } }),
  updateStage: (id, stage) =>
    api.patch(`/production/batches/${id}/stage`, null, { params: { stage } }),

  // Production Output APIs
  recordOutput: (batchId, data) => api.post(`/production/batches/${batchId}/output`, data),
  recordOutputWithLocation: (batchId, data) => api.post(`/production/batches/${batchId}/output/location`, data),
  completeBatchAndMoveToInventory: (batchId, data) => api.post(`/production/batches/${batchId}/complete-and-move`, data),
  getOutputs: (page = 0, size = 20) => api.get('/production/batches/outputs', { params: { page, size } }),
  getOutputsByBatch: (batchId) => api.get(`/production/batches/${batchId}/outputs`),
};

// Vehicle APIs
export const vehicleApi = {
  getAll: (page = 0, size = 20) =>
    api.get('/vehicles', { params: { page, size } }),
  getById: (id) => api.get(`/vehicles/${id}`),
};

// Driver APIs
export const driverApi = {
  getAll: (page = 0, size = 20, search = '') =>
    api.get('/drivers', { params: { page, size, search } }),
  listActive: () => api.get('/drivers/active'),
  eligibleForVehicle: (id) => api.get(`/drivers/${id}/active`),
  getById: (id) => api.get(`/drivers/${id}`),
  create: (data) => api.post('/drivers', data),
  update: (id, data) => api.put(`/drivers/${id}`, data),
  delete: (id) => api.delete(`/drivers/${id}`),
};

// Dispatch APIs
export const dispatchApi = {
  create: (data) => api.post('/dispatches', data),
  getAll: (page = 0, size = 20) =>
    api.get('/dispatches', { params: { page, size } }),
  getById: (id) => api.get(`/dispatches/${id}`),
  updateStatus: (id, status, vehicleId) =>
    api.patch(`/dispatches/${id}/status`, { status, ...(vehicleId ? { vehicleId } : {}) }),
  delete: (id) => api.delete(`/dispatches/${id}`),
  // Server-side KPI stats (authoritative; not limited to the current page)
  countByStatus: (status) =>
    api.get('/dispatches/stats/count-by-status', { params: { status } }),
  totalDeliveredBricks: (startDate) =>
    api.get('/dispatches/stats/delivered-bricks', { params: { startDate } }),
};

// Coal APIs
export const coalApi = {
  getPurchases: (page = 0, size = 20, search = '') =>
    api.get('/coal/purchases', { params: { page, size, search } }),
  createPurchase: (data) => api.post('/coal/purchases', data),
  getPurchaseById: (id) => api.get(`/coal/purchases/${id}`),
  deletePurchase: (id) => api.delete(`/coal/purchases/${id}`),
  getConsumptions: (page = 0, size = 20, search = '') =>
    api.get('/coal/consumptions', { params: { page, size, search } }),
  createConsumption: (data) => api.post('/coal/consumptions', data),
  getConsumptionById: (id) => api.get(`/coal/consumptions/${id}`),
  getStock: () => api.get('/coal/stock'),
  updateOpeningStock: (openingStock) =>
    api.patch('/coal/stock/opening', null, { params: { openingStock } }),
  resetStock: (openingStock) =>
    api.put('/coal/stock/reset', null, { params: { openingStock } }),
  getPaymentsByPurchase: (purchaseId) => api.get(`/coal/purchases/${purchaseId}/payments`),
  getPurchaseTotalPaid: (purchaseId) => api.get(`/coal/purchases/${purchaseId}/total-paid`),
  getPurchaseOutstanding: (purchaseId) => api.get(`/coal/purchases/${purchaseId}/outstanding`),
};

// Expense APIs
export const expenseApi = {
  create: (data) => api.post('/expenses', data),
  getAll: (page = 0, size = 20, search = '', startDate = '', endDate = '', category = '') =>
    api.get('/expenses', { params: { page, size, search, startDate, endDate, category } }),
  getById: (id) => api.get(`/expenses/${id}`),
  cancel: (id) => api.patch(`/expenses/${id}/cancel`),
  getReport: (startDate, endDate, category) =>
    api.get('/expenses/report', { params: { startDate, endDate, category } }),
};

// Rent APIs (Land Rent & Chimney Rent)
export const rentApi = {
  create: (data) => api.post('/rent', data),
  getAll: (page = 0, size = 20, search = '', rentType = '') =>
    api.get('/rent', { params: { page, size, search, rentType } }),
  getById: (id) => api.get(`/rent/${id}`),
  update: (id, data) => api.put(`/rent/${id}`, data),
  cancel: (id) => api.patch(`/rent/${id}/cancel`),
  expire: (id) => api.patch(`/rent/${id}/expire`),
  getReport: () => api.get('/rent/report'),
  getActive: () => api.get('/rent/active'),
  getDocuments: (rentId) => api.get(`/rent/${rentId}/documents`),
  uploadDocument: (rentId, formData) => api.post(`/rent/${rentId}/documents`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  deleteDocument: (rentId, docId) => api.delete(`/rent/${rentId}/documents/${docId}`),
  downloadDocument: (rentId, docId) => api.get(`/rent/${rentId}/documents/${docId}/download`, { responseType: 'blob' }),

  // Payment APIs
  createPayment: (rentId, data) => api.post(`/rent/${rentId}/payments`, data),
  getPayments: (rentId, page = 0, size = 10) =>
    api.get(`/rent/${rentId}/payments`, { params: { page, size } }),
  getPaymentById: (rentId, paymentId) => api.get(`/rent/${rentId}/payments/${paymentId}`),
  cancelPayment: (rentId, paymentId) => api.patch(`/rent/${rentId}/payments/${paymentId}/cancel`),
  reversePayment: (rentId, paymentId) => api.patch(`/rent/${rentId}/payments/${paymentId}/reverse`),
};

// Report APIs
export const reportApi = {
  getSalesReport: (startDate, endDate) =>
    api.get('/reports/sales', { params: { startDate, endDate } }),
  getInventoryReport: () => api.get('/reports/inventory'),
  getProfitReport: (startDate, endDate) =>
    api.get('/reports/profit', { params: { startDate, endDate } }),
};

// Backup APIs
export const backupApi = {
  backup: () => api.post('/admin/backup/backup'),
  restore: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/admin/backup/restore', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  download: (filename) =>
    api.get(`/admin/backup/download/${filename}`, { responseType: 'blob' }),
  list: () => api.get('/admin/backup/list'),
};

export default api;
