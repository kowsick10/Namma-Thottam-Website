import api from './client';

// Every function maps 1:1 to a Spring Boot endpoint and returns response.data.
const data = (promise) => promise.then((res) => res.data);
const withPin = (pincode) => (pincode ? { params: { pincode } } : undefined);

export const authApi = {
  register: (body) => data(api.post('/auth/register', body)),
  login: (body) => data(api.post('/auth/login', body)),
  adminLogin: (body) => data(api.post('/auth/admin/login', body)),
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

  coupons: () => data(api.get('/admin/coupons')),
  createCoupon: (body) => data(api.post('/admin/coupons', body)),
  updateCoupon: (id, body) => data(api.put(`/admin/coupons/${id}`, body)),
  deleteCoupon: (id) => data(api.delete(`/admin/coupons/${id}`)),
};
