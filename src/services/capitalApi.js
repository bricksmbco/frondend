import api from './api';

export const capitalApi = {
  getAll: (page = 0, size = 20) =>
    api.get('/capital', { params: { page, size } }),

  getYears: () => api.get('/capital/years'),

  getByYear: (year, page = 0, size = 20) =>
    api.get(`/capital/year/${year}`, { params: { page, size } }),

  getYearSummary: (year) => api.get(`/capital/year/${year}/summary`),

  getById: (id) => api.get(`/capital/${id}`),

  create: (data) => api.post('/capital', data),

  update: (id, data) => api.put(`/capital/${id}`, data),

  cancel: (id) => api.patch(`/capital/${id}/cancel`),

  recordPayment: (id, amount, paymentMode, referenceNumber) =>
    api.post(`/capital/${id}/payment`, null, {
      params: { amount, paymentMode, referenceNumber }
    }),

  // New endpoints for additional features
  recordBulkPayment: (id, amount, paymentMode, referenceNumber, remarks) =>
    api.post(`/capital/${id}/bulk-payment`, null, {
      params: { amount, paymentMode, referenceNumber, remarks }
    }),

  getPaymentHistory: (investmentId) =>
    api.get(`/capital/${investmentId}/payments`),

  generatePdfReport: (year) =>
    api.get(`/capital/report/pdf?year=${year}`, { responseType: 'blob' }),

  sendNotifications: (year) =>
    api.post(`/capital/${year}/notifications`)
};

export default capitalApi;
