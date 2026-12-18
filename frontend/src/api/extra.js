import api from './client';

export const notificationsApi = {
  list: () => api.get('/notifications').then(r => r.data),
  unreadCount: () => api.get('/notifications/unread-count').then(r => r.data),
  markRead: (id) => api.post(`/notifications/${id}/read`).then(r => r.data),
  markAllRead: () => api.post('/notifications/read-all').then(r => r.data),
};

export const messagesApi = {
  conversations: () => api.get('/messages').then(r => r.data),
  start: (data) => api.post('/messages/start', data).then(r => r.data),
  thread: (id) => api.get(`/messages/${id}`).then(r => r.data),
  send: (id, body) => api.post(`/messages/${id}`, { body }).then(r => r.data),
};

export const recommendApi = {
  // `recent` = product IDs viewed in this browser, so guests get personal picks too.
  forMe: (limit = 8, recent = []) => api.get('/recommend/for-me', { params: { limit, recent: recent.join(',') || undefined } }).then(r => r.data),
  similar: (id, limit = 4) => api.get(`/recommend/similar/${id}`, { params: { limit } }).then(r => r.data),
  alsoViewed: (id, limit = 4) => api.get(`/recommend/also-viewed/${id}`, { params: { limit } }).then(r => r.data),
  forCart: (limit = 4) => api.get('/recommend/cart', { params: { limit } }).then(r => r.data),
  suggest: (q, limit = 6) => api.get('/recommend/suggest', { params: { q, limit } }).then(r => r.data),
  trackView: (id) => api.post(`/recommend/track-view/${id}`).then(r => r.data).catch(() => {}),
};

export const currencyApi = {
  list: () => api.get('/currency').then(r => r.data),
};

export const preOrdersApi = {
  create: (data) => api.post('/pre-orders', data).then(r => r.data),
  mine: () => api.get('/pre-orders/mine').then(r => r.data),
  cancel: (id) => api.post(`/pre-orders/${id}/cancel`).then(r => r.data),
  // Admin: all pre-orders. Vendor: pre-orders for the vendor's own products.
  list: () => api.get('/pre-orders').then(r => r.data),
  update: (id, data) => api.patch(`/pre-orders/${id}`, data).then(r => r.data),
};
