import api from './client';

const CACHE_PREFIX = 'rw_catalogue_cache:';
function readCache(key) {
  try { const raw = localStorage.getItem(CACHE_PREFIX + key); return raw ? JSON.parse(raw) : null; }
  catch { return null; }
}
function writeCache(key, value) {
  try { localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value)); } catch { /* storage may be full or unavailable */ }
}
function stableKey(value) {
  return JSON.stringify(Object.fromEntries(Object.entries(value || {}).sort(([a], [b]) => a.localeCompare(b))));
}

export const productsApi = {
  async list(params = {}) {
    const key = `list:${stableKey(params)}`;
    try { const { data } = await api.get('/products', { params }); writeCache(key, data); return data; }
    catch (error) { const cached = readCache(key); if (cached) return { ...cached, offline: true }; throw error; }
  },
  async featured() {
    try { const { data } = await api.get('/products/featured'); writeCache('featured', data); return data; }
    catch (error) { const cached = readCache('featured'); if (cached) return { ...cached, offline: true }; throw error; }
  },
  async get(id) {
    const key = `product:${id}`;
    try { const { data } = await api.get(`/products/${id}`); writeCache(key, data); return data; }
    catch (error) { const cached = readCache(key); if (cached) return { ...cached, offline: true }; throw error; }
  },
};
