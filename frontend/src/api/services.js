import api from './client';

// Every function maps 1:1 to a Spring Boot endpoint and returns response.data.
const data = (promise) => promise.then((res) => res.data);
const withPin = (pincode) => (pincode ? { params: { pincode } } : undefined);

export const authApi = {
  register: (body) => data(api.post('/auth/register', body)),
  login: (body) => data(api.post('/auth/login', body)),
  adminLogin: (body) => data(api.post('/auth/admin/login', body)),
  partnerRegister: (body) => data(api.post('/auth/partner/register', body)),
  me: () => data(api.get('/auth/me')),
  forgotPassword: (email) => data(api.post('/auth/forgot-password', { email })),
  resetPassword: (token, newPassword) => data(api.post('/auth/reset-password', { token, newPassword })),
};

export const userApi = {
  profile: () => data(api.get('/users/me')),
  updateProfile: (body) => data(api.put('/users/me', body)),
  changePassword: (body) => data(api.put('/users/me/password', body)),
  addresses: () => data(api.get('/users/me/addresses')),
  addAddress: (body) => data(api.post('/users/me/addresses', body)),
  updateAddress: (id, body) => data(api.put(`/users/me/addresses/${id}`, body)),
  setDefaultAddress: (id) => data(api.put(`/users/me/addresses/${id}/default`)),
  deleteAddress: (id) => data(api.delete(`/users/me/addresses/${id}`)),
  payments: () => data(api.get('/users/me/payments')),
};

export const catalogApi = {
  home: () => data(api.get('/home')),
  categories: () => data(api.get('/categories')),
  category: (slug) => data(api.get(`/categories/${slug}`)),
  products: (params) => data(api.get('/products', { params })),
  product: (slug) => data(api.get(`/products/${slug}`)),
  related: (slug) => data(api.get(`/products/${slug}/related`)),
  suggest: (q) => data(api.get('/products/suggest', { params: { q } })),
  coupons: () => data(api.get('/coupons')),
};

export const cartApi = {
  get: (pincode) => data(api.get('/cart', withPin(pincode))),
  add: (productId, quantity, pincode) => data(api.post('/cart/items', { productId, quantity }, withPin(pincode))),
  update: (productId, quantity, pincode) => data(api.put(`/cart/items/${productId}`, { quantity }, withPin(pincode))),
  remove: (productId, pincode) => data(api.delete(`/cart/items/${productId}`, withPin(pincode))),
  clear: () => data(api.delete('/cart')),
  merge: (items, pincode) => data(api.post('/cart/merge', { items }, withPin(pincode))),
  applyCoupon: (code, pincode) => data(api.post('/cart/coupon', { code }, withPin(pincode))),
  removeCoupon: (pincode) => data(api.delete('/cart/coupon', withPin(pincode))),
};

export const deliveryApi = {
  check: (pincode) => data(api.get('/delivery/check', { params: { pincode } })),
  slots: (pincode) => data(api.get('/delivery/slots', { params: { pincode } })),
};

export const orderApi = {
  place: (body) => data(api.post('/orders', body)),
  mine: (page = 0, size = 10) => data(api.get('/orders', { params: { page, size } })),
  get: (orderNumber) => data(api.get(`/orders/${orderNumber}`)),
  cancel: (orderNumber, reason) => data(api.post(`/orders/${orderNumber}/cancel`, { reason })),
  tracking: (orderNumber) => data(api.get(`/orders/${orderNumber}/tracking`)),
  rate: (orderNumber, rating, comment) => data(api.post(`/orders/${orderNumber}/rating`, { rating, comment })),
};

export const paymentApi = {
  createRazorpayOrder: (orderNumber) => data(api.post('/payments/razorpay/order', { orderNumber })),
  verify: (body) => data(api.post('/payments/razorpay/verify', body)),
  failure: (body) => data(api.post('/payments/razorpay/failure', body)),
};

export const adminApi = {
  dashboard: () => data(api.get('/admin/dashboard')),
  salesReport: (from, to) => data(api.get('/admin/reports/sales', { params: { from, to } })),

  products: (params) => data(api.get('/admin/products', { params })),
  product: (id) => data(api.get(`/admin/products/${id}`)),
  createProduct: (body) => data(api.post('/admin/products', body)),
  updateProduct: (id, body) => data(api.put(`/admin/products/${id}`, body)),
  deleteProduct: (id) => data(api.delete(`/admin/products/${id}`)),
  uploadProductImage: (id, file) => {
    const form = new FormData();
    form.append('file', file);
    return data(api.post(`/admin/products/${id}/images`, form, { headers: { 'Content-Type': 'multipart/form-data' } }));
  },
  deleteProductImage: (id, imageId) => data(api.delete(`/admin/products/${id}/images/${imageId}`)),
  primaryProductImage: (id, imageId) => data(api.put(`/admin/products/${id}/images/${imageId}/primary`)),

  categories: () => data(api.get('/admin/categories')),
  createCategory: (body) => data(api.post('/admin/categories', body)),
  updateCategory: (id, body) => data(api.put(`/admin/categories/${id}`, body)),
  deleteCategory: (id) => data(api.delete(`/admin/categories/${id}`)),

  banners: () => data(api.get('/admin/banners')),
  createBanner: (body) => data(api.post('/admin/banners', body)),
  updateBanner: (id, body) => data(api.put(`/admin/banners/${id}`, body)),
  deleteBanner: (id) => data(api.delete(`/admin/banners/${id}`)),

  upload: (file, folder) => {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', folder);
    return data(api.post('/admin/uploads', form, { headers: { 'Content-Type': 'multipart/form-data' } }));
  },

  inventory: (params) => data(api.get('/admin/inventory', { params })),
  updateInventory: (productId, body) => data(api.put(`/admin/inventory/${productId}`, body)),

  orders: (params) => data(api.get('/admin/orders', { params })),
  order: (id) => data(api.get(`/admin/orders/${id}`)),
  updateOrderStatus: (id, status, note) => data(api.put(`/admin/orders/${id}/status`, { status, note })),
  markRefunded: (id) => data(api.put(`/admin/orders/${id}/refund`)),

  payments: (params) => data(api.get('/admin/payments', { params })),

  customers: (params) => data(api.get('/admin/customers', { params })),
  setCustomerStatus: (id, enabled) => data(api.put(`/admin/customers/${id}/status`, { enabled })),

  zones: () => data(api.get('/admin/delivery/zones')),
  createZone: (body) => data(api.post('/admin/delivery/zones', body)),
  updateZone: (id, body) => data(api.put(`/admin/delivery/zones/${id}`, body)),
  deleteZone: (id) => data(api.delete(`/admin/delivery/zones/${id}`)),
  slots: () => data(api.get('/admin/delivery/slots')),
  createSlot: (body) => data(api.post('/admin/delivery/slots', body)),
  updateSlot: (id, body) => data(api.put(`/admin/delivery/slots/${id}`, body)),
  deleteSlot: (id) => data(api.delete(`/admin/delivery/slots/${id}`)),

  stores: () => data(api.get('/admin/stores')),
  createStore: (body) => data(api.post('/admin/stores', body)),
  updateStore: (id, body) => data(api.put(`/admin/stores/${id}`, body)),
  managers: () => data(api.get('/admin/store-managers')),
  createManager: (body) => data(api.post('/admin/store-managers', body)),
  updateManager: (id, body) => data(api.put(`/admin/store-managers/${id}`, body)),
  partners: (params) => data(api.get('/admin/partners', { params })),
  decideKyc: (id, body) => data(api.put(`/admin/partners/${id}/kyc`, body)),
  verifyBank: (id, verified) => data(api.put(`/admin/partners/${id}/bank-verification`, { verified })),
  setPartnerStatus: (id, enabled) => data(api.put(`/admin/partners/${id}/status`, { enabled })),
  payouts: (params) => data(api.get('/admin/payouts', { params })),
  decidePayout: (id, body) => data(api.put(`/admin/payouts/${id}`, body)),
  sos: () => data(api.get('/admin/sos')),
  resolveSos: (id) => data(api.post(`/admin/sos/${id}/resolve`)),

  coupons: () => data(api.get('/admin/coupons')),
  createCoupon: (body) => data(api.post('/admin/coupons', body)),
  updateCoupon: (id, body) => data(api.put(`/admin/coupons/${id}`, body)),
  deleteCoupon: (id) => data(api.delete(`/admin/coupons/${id}`)),
};

/** Dark store (store manager) dashboard. */
export const storeApi = {
  dashboard: () => data(api.get('/store/dashboard')),
  me: () => data(api.get('/store/me')),
  updateSettings: (body) => data(api.put('/store/settings', body)),

  queue: () => data(api.get('/store/queue')),
  orders: (params) => data(api.get('/store/orders', { params })),
  order: (id) => data(api.get(`/store/orders/${id}`)),
  accept: (id) => data(api.post(`/store/orders/${id}/accept`)),
  pick: (id, body) => data(api.post(`/store/orders/${id}/pick`, body)),
  pack: (id) => data(api.post(`/store/orders/${id}/pack`)),
  cancel: (id, reason) => data(api.post(`/store/orders/${id}/cancel`, { reason })),
  assign: (id, partnerId) => data(api.post(`/store/orders/${id}/assign`, { partnerId })),

  stock: (params) => data(api.get('/store/stock', { params })),
  scan: (barcode) => data(api.get('/store/stock/scan', { params: { barcode } })),
  batches: (productId) => data(api.get(`/store/stock/${productId}/batches`)),
  expiring: (days = 7) => data(api.get('/store/stock/expiring', { params: { days } })),
  receive: (body) => data(api.post('/store/stock/receive', body)),
  adjust: (body) => data(api.post('/store/stock/adjust', body)),
  setThreshold: (productId, lowStockThreshold) => data(api.put(`/store/stock/${productId}/threshold`, { lowStockThreshold })),
  movements: (params) => data(api.get('/store/stock/movements', { params })),
  replenishment: () => data(api.get('/store/stock/replenishment')),

  suppliers: () => data(api.get('/store/suppliers')),
  createSupplier: (body) => data(api.post('/store/suppliers', body)),
  updateSupplier: (id, body) => data(api.put(`/store/suppliers/${id}`, body)),
  purchaseOrders: (params) => data(api.get('/store/purchase-orders', { params })),
  createPurchaseOrder: (body) => data(api.post('/store/purchase-orders', body)),
  markOrdered: (id) => data(api.post(`/store/purchase-orders/${id}/ordered`)),
  cancelPurchaseOrder: (id) => data(api.post(`/store/purchase-orders/${id}/cancel`)),
  receivePurchaseOrder: (id, lines) => data(api.post(`/store/purchase-orders/${id}/receive`, { lines })),

  partners: () => data(api.get('/store/partners')),
  settleCash: (partnerId) => data(api.post(`/store/partners/${partnerId}/settle-cash`)),
  staff: () => data(api.get('/store/staff')),
  sos: () => data(api.get('/store/sos')),
  resolveSos: (id) => data(api.post(`/store/sos/${id}/resolve`)),

  report: (from, to) => data(api.get('/store/reports', { params: { from, to } })),
  reportCsv: (from, to) => api.get('/store/reports/orders.csv', { params: { from, to }, responseType: 'blob' }).then((r) => r.data),
};

/** Delivery partner app. */
export const partnerApi = {
  me: () => data(api.get('/partner/me')),
  update: (body) => data(api.put('/partner/me', body)),
  setOnline: (online) => data(api.put('/partner/online', { online })),
  location: (latitude, longitude) => data(api.post('/partner/location', { latitude, longitude })),
  tasks: () => data(api.get('/partner/tasks')),
  accept: (id) => data(api.post(`/partner/tasks/${id}/accept`)),
  reject: (id, reason) => data(api.post(`/partner/tasks/${id}/reject`, { reason })),
  pickup: (id, pickupCode) => data(api.post(`/partner/tasks/${id}/pickup`, { pickupCode })),
  deliver: (id, body) => data(api.post(`/partner/tasks/${id}/deliver`, body)),
  history: (page = 0) => data(api.get('/partner/history', { params: { page, size: 20 } })),
  earnings: () => data(api.get('/partner/earnings')),
  requestPayout: (amount) => data(api.post('/partner/payouts', { amount })),
  sos: (body) => data(api.post('/partner/sos', body)),
};
