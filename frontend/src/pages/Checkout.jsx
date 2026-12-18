import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PayPalScriptProvider, PayPalButtons } from '@paypal/react-paypal-js';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useAuth } from '../context/AuthContext';
import { paymentApi } from '../api/payment';

const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID || '';
const DUMMY_BUYERS = ['test-buyer@example.com', 'buyer.malaysia@example.com', 'buyer.uae@example.com'];

export default function Checkout() {
  const { items, subtotal, refresh } = useCart();
  const { format, code } = useCurrency();
  const { user } = useAuth();
  const navigate = useNavigate();
  const shipping = 15;
  const total = subtotal + shipping;
  const [shippingForm, setShippingForm] = useState({ full_name: user?.full_name || '', phone: user?.phone || '', line1: '', city: user?.city || '', country: user?.country || '' });
  const [err, setErr] = useState('');
  const [placing, setPlacing] = useState(false);
  const [config, setConfig] = useState(null);
  const [testOrder, setTestOrder] = useState(null);   // open test-payment dialog
  const [payerId, setPayerId] = useState(DUMMY_BUYERS[0]);
  const setField = (key, value) => setShippingForm(current => ({ ...current, [key]: value }));
  const canPay = items.length > 0 && ['full_name', 'phone', 'line1', 'city', 'country'].every(key => String(shippingForm[key] || '').trim());

  useEffect(() => {
    paymentApi.config().then(setConfig).catch(() => setConfig({ paypal_configured: false, test_mode: false }));
  }, []);

  const realPaypal = Boolean(config?.paypal_configured && PAYPAL_CLIENT_ID);
  const testMode = Boolean(config?.test_mode);

  function finish(result) {
    if (!result.order?.id || result.status !== 'COMPLETED') throw new Error('The payment did not return a completed order.');
    return refresh().then(() => navigate(`/order/${result.order.id}`, { state: { order: result.order } }));
  }

  // ---- Real PayPal (Sandbox / Live) ----
  async function createPaypalOrder() {
    setErr('');
    const result = await paymentApi.createPaypalOrder({ shipping: shippingForm });
    return result.id;
  }

  async function capturePaypalOrder(data) {
    setErr(''); setPlacing(true);
    try { await finish(await paymentApi.capturePaypalOrder(data.orderID)); }
    catch (error) { setErr(error.response?.data?.error || error.message || 'Payment could not be completed.'); await refresh(); }
    finally { setPlacing(false); }
  }

  // ---- Test mode (simulated PayPal, dummy PayPal ID, no real money) ----
  async function startTestPayment() {
    setErr(''); setPlacing(true);
    try { setTestOrder(await paymentApi.createTestOrder({ shipping: shippingForm })); }
    catch (error) { setErr(error.response?.data?.error || 'Could not start the test payment.'); }
    finally { setPlacing(false); }
  }

  async function approveTestPayment(event) {
    event.preventDefault();
    setErr(''); setPlacing(true);
    try { await finish(await paymentApi.captureTestOrder(testOrder.id, payerId.trim())); setTestOrder(null); }
    catch (error) { setErr(error.response?.data?.error || error.message || 'Test payment failed.'); await refresh(); }
    finally { setPlacing(false); }
  }

  function cancelTestPayment() {
    setTestOrder(null);
    setErr('Payment was cancelled. No order has been placed.');
  }

  return (
    <div className="container section">
      <h2>Checkout</h2>
      {err && <div className="alert alert-error">{err}</div>}
      <div className="split" style={{ marginTop: 32 }}>
        <div>
          <h3>Shipping Address</h3>
          <form className="form-stack" style={{ maxWidth: '100%' }} onSubmit={event => event.preventDefault()}>
            {[
              ['full_name', 'Full Name'], ['phone', 'Phone'], ['line1', 'Address'], ['city', 'City'], ['country', 'Country'],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="label" htmlFor={`ship-${key}`}>{label}</label>
                <input id={`ship-${key}`} className="input" value={shippingForm[key]} onChange={event => setField(key, event.target.value)} required />
              </div>
            ))}
          </form>
        </div>
        <div className="summary-card">
          <h3>Payment</h3>
          <div className="summary-row"><span>Subtotal</span><span>{format(subtotal)}</span></div>
          <div className="summary-row"><span>Shipping</span><span>{format(shipping)}</span></div>
          <div className="summary-row total"><span>Total</span><span>{format(total)}</span></div>
          {code !== 'USD' && <p className="muted" style={{ fontSize: 11, marginTop: 4 }}>PayPal charges in USD. Display prices are shown in {code}; the server calculates the final USD amount.</p>}
          {!items.length && <p className="alert alert-error">Your cart is empty. Add an in-stock product before checkout.</p>}
          {items.length > 0 && !canPay && <p className="muted mt-4" style={{ fontSize: 13 }}>Complete all shipping fields to enable payment.</p>}

          {canPay && realPaypal && (
            <div style={{ marginTop: 20 }}>
              <PayPalScriptProvider options={{ clientId: PAYPAL_CLIENT_ID, currency: 'USD', intent: 'capture' }}>
                <PayPalButtons
                  disabled={placing}
                  style={{ layout: 'vertical', label: 'pay' }}
                  createOrder={createPaypalOrder}
                  onApprove={capturePaypalOrder}
                  onCancel={() => setErr('Payment was cancelled. No order has been placed.')}
                  onError={() => setErr('PayPal could not complete the payment. Please retry or contact support.')}
                />
              </PayPalScriptProvider>
            </div>
          )}

          {canPay && testMode && (
            <div className="test-pay">
              <span className="test-badge">TEST MODE</span>
              <p>Pay with a <strong>dummy PayPal ID</strong>. This is a simulation for testing — no real PayPal account, password or money is used.</p>
              <button type="button" className="btn btn-primary btn-block" onClick={startTestPayment} disabled={placing}>
                {placing && !testOrder ? 'Preparing…' : 'Pay with PayPal (test mode)'}
              </button>
            </div>
          )}

          {placing && !testOrder && realPaypal && <p className="muted">Verifying payment and creating your order…</p>}

          {config && !realPaypal && !testMode && (
            <div className="alert alert-error mt-4">
              PayPal is not configured. Set VITE_PAYPAL_CLIENT_ID in frontend/.env and PAYPAL_CLIENT_ID plus PAYPAL_CLIENT_SECRET in backend/.env, or enable PAYMENT_TEST_MODE=true in backend/.env for test payments.
            </div>
          )}
          <p className="muted mt-2" style={{ fontSize: 11 }}>Your order is created only after the server confirms the payment.</p>
        </div>
      </div>

      {testOrder && (
        <div className="test-pay-backdrop" role="dialog" aria-modal="true" aria-labelledby="test-pay-title">
          <form className="test-pay-dialog" onSubmit={approveTestPayment}>
            <div className="test-pay-head">
              <span className="test-badge">TEST MODE · SIMULATED PAYPAL</span>
              <button type="button" className="test-pay-close" onClick={cancelTestPayment} aria-label="Cancel payment">×</button>
            </div>
            <h3 id="test-pay-title">Approve test payment</h3>
            <div className="test-pay-amount">
              <span>Pay Riwaayat</span>
              <strong>${Number(testOrder.amount).toFixed(2)} USD</strong>
            </div>
            <label className="label" htmlFor="dummy-paypal-id">Dummy PayPal ID</label>
            <input id="dummy-paypal-id" className="input" type="email" required value={payerId} onChange={e => setPayerId(e.target.value)} autoComplete="off" />
            <div className="test-pay-chips">
              {DUMMY_BUYERS.map(id => <button type="button" key={id} className={`chip ${payerId === id ? 'on' : ''}`} onClick={() => setPayerId(id)}>{id}</button>)}
            </div>
            <p className="muted test-pay-note">Use any made-up email. No password is needed and nothing is charged. The order and payment will appear in Admin Studio → Payments.</p>
            <div className="flex" style={{ marginTop: 16 }}>
              <button className="btn btn-primary" disabled={placing}>{placing ? 'Processing…' : `Approve & pay $${Number(testOrder.amount).toFixed(2)}`}</button>
              <button type="button" className="btn btn-outline" onClick={cancelTestPayment} disabled={placing}>Cancel</button>
            </div>
            <p className="muted" style={{ fontSize: 11, marginTop: 12 }}>Reference {testOrder.id.slice(0, 18)}…</p>
          </form>
        </div>
      )}
    </div>
  );
}
