import api from './client';

export const cartApi = {
  get: () => api.get('/cart').then(r => r.data),
  add: (data) => api.post('/cart', data).then(r => r.data),
  update: (id, qty) => api.put(`/cart/${id}`, { qty }).then(r => r.data),
  remove: (id) => api.delete(`/cart/${id}`).then(r => r.data),
  clear: () => api.delete('/cart').then(r => r.data),
};
