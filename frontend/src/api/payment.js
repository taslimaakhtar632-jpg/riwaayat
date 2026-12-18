import api from './client';

export const paymentApi = {
  // Which payment options are available (real PayPal and/or test mode).
  config: () => api.get('/payment/config').then(r => r.data),
  // Real PayPal Checkout (needs Sandbox/Live keys in the .env files)
  createPaypalOrder: (data) => api.post('/payment/paypal/create-order', data).then(r => r.data),
  capturePaypalOrder: (orderID) => api.post(`/payment/paypal/capture/${orderID}`).then(r => r.data),
  // Simulated PayPal test checkout (dummy PayPal ID, no real money)
  createTestOrder: (data) => api.post('/payment/test/create-order', data).then(r => r.data),
  captureTestOrder: (orderID, payer_id) => api.post(`/payment/test/capture/${orderID}`, { payer_id }).then(r => r.data),
};
