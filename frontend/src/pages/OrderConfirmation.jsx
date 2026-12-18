import { useEffect, useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { ordersApi } from '../api/orders';

export default function OrderConfirmation() {
  const { id } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(location.state?.order || null);

  useEffect(() => {
    if (!order) ordersApi.get(id).then(d => setOrder(d.order)).catch(() => {});
  }, [id, order]);

  if (!order) return <div className="container section"><p>Loading…</p></div>;
  const isTest = String(order.paypal_order_id || '').startsWith('TEST-') || order.payment_mode === 'test';

  return (
    <div className="container section text-center" style={{ maxWidth: 560, margin: '0 auto' }}>
      <div className="alert alert-success">Order placed successfully!</div>
      <h2>Thank You</h2>
      <p className="muted">Order <Link to={`/track-order/${encodeURIComponent(order.order_number)}`}><strong>{order.order_number}</strong></Link></p>
      <p>Total: <strong>${Number(order.total_usd).toFixed(2)}</strong></p>
      <p>Status: <strong>{order.status}</strong> · Payment: <strong>{order.payment_status}</strong></p>
      {order.paypal_capture_id && <p className="muted" style={{ fontSize: 13 }}>Transaction ID: {order.paypal_capture_id}</p>}
      {isTest && <p className="test-note"><span className="test-badge">TEST MODE</span> Simulated PayPal payment — no real money was charged.</p>}
      <div className="flex" style={{ justifyContent: 'center', marginTop: 32 }}>
        <Link to={`/track-order/${order.order_number}`} className="btn btn-primary">Track Order</Link>
        <Link to="/shop" className="btn btn-outline">Continue Shopping</Link>
      </div>
    </div>
  );
}
