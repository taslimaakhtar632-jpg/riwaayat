/** PayPal Checkout SDK client plus a small REST helper for capture refunds. */
const checkoutNodeJssdk = require('@paypal/checkout-server-sdk');
require('dotenv').config();

function isConfigured() {
  return Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

function mode() { return String(process.env.PAYPAL_MODE || 'sandbox').toLowerCase(); }

/**
 * Test mode = simulated PayPal checkout with a dummy PayPal ID. No money moves
 * and PayPal is never contacted. It is ALWAYS off in production and whenever
 * PAYPAL_MODE=live, whatever PAYMENT_TEST_MODE says. In development it is on by
 * default until real PayPal Sandbox keys are added; set PAYMENT_TEST_MODE=true
 * to keep it alongside Sandbox, or PAYMENT_TEST_MODE=false to switch it off.
 */
function testModeEnabled() {
  if (String(process.env.NODE_ENV || '').toLowerCase() === 'production' || mode() === 'live') return false;
  const flag = String(process.env.PAYMENT_TEST_MODE || '').trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return !isConfigured();
}
function apiBase() {
  if (mode() === 'live') return 'https://api-m.paypal.com';
  if (mode() === 'sandbox') return 'https://api-m.sandbox.paypal.com';
  throw new Error('PAYPAL_MODE must be sandbox or live.');
}

function environment() {
  if (!isConfigured()) throw new Error('PayPal credentials are not configured.');
  if (mode() === 'live') return new checkoutNodeJssdk.core.LiveEnvironment(process.env.PAYPAL_CLIENT_ID, process.env.PAYPAL_CLIENT_SECRET);
  if (mode() === 'sandbox') return new checkoutNodeJssdk.core.SandboxEnvironment(process.env.PAYPAL_CLIENT_ID, process.env.PAYPAL_CLIENT_SECRET);
  throw new Error('PAYPAL_MODE must be sandbox or live.');
}

const client = () => new checkoutNodeJssdk.core.PayPalHttpClient(environment());

async function accessToken() {
  if (!isConfigured()) throw new Error('PayPal credentials are not configured.');
  const response = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Error(`PayPal token request failed (${response.status}).`);
  return result.access_token;
}

async function refundCapture(captureId) {
  const token = await accessToken();
  const response = await fetch(`${apiBase()}/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': `rw-refund-${captureId}`,
    },
    body: '{}',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`PayPal refund request failed (${response.status}).`);
  return result;
}

module.exports = { client, sdk: checkoutNodeJssdk, isConfigured, refundCapture, mode, testModeEnabled };
