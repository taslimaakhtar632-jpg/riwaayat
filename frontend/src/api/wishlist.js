import api from './client';

export const wishlistApi = {
  get: () => api.get('/wishlist').then(r => r.data),
  add: (product_id) => api.post('/wishlist', { product_id }).then(r => r.data),
  remove: (product_id) => api.delete(`/wishlist/${product_id}`).then(r => r.data),
};
