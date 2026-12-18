import api from './client';

export const ordersApi = {
  list: () => api.get('/orders').then(r => r.data),
  get: (id) => api.get(`/orders/${id}`).then(r => r.data),
  track: (orderNumber) => api.get(`/orders/track/${encodeURIComponent(orderNumber)}`).then(r => r.data),
};
