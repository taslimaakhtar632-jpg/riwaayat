import api from './client';

export const messagesApi = {
  conversations: () => api.get('/messages').then(r => r.data),
  start: (data) => api.post('/messages/start', data).then(r => r.data),
  thread: (id) => api.get(`/messages/${id}`).then(r => r.data),
  send: (id, body) => api.post(`/messages/${id}`, { body }).then(r => r.data),
};
