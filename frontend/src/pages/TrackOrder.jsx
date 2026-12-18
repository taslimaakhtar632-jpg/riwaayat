import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { ordersApi } from '../api/orders';

const label = value => ({ pending: 'Order received', processing: 'Being prepared', ready: 'Ready for shipment', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' }[value] || value || 'Unknown');

export default function TrackOrder() {
  const { orderNumber: paramNum } = useParams();
  const [orderNumber, setOrderNumber] = useState(paramNum || '');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchTracking = useCallback(async (number, showError = true) => {
    const query = String(number || '').trim();
    if (!query) return;
    try {
      const result = await ordersApi.track(query);
      setData(result);
      setErr('');
    } catch {
      if (showError) setErr('Order not found in your account. Check your order or carrier tracking ID.');
    }
  }, []);

  async function track(event, number) {
    event?.preventDefault();
    const query = (number ?? orderNumber).trim();
    if (!query) return;
    setErr(''); setData(null); setLoading(true);
    await fetchTracking(query);
    setLoading(false);
  }

  useEffect(() => { if (paramNum) track(undefined, paramNum); }, [paramNum]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!data?.order_number) return undefined;
    const timer = setInterval(() => fetchTracking(data.order_number, false), 15000);
    return () => clearInterval(timer);
  }, [data?.order_number, fetchTracking]);

  return (
    <div className="container section" style={{ maxWidth: 640, margin: '0 auto' }}>
      <h2 className="text-center">Track Your Order</h2>
      <p className="text-center muted">Store fulfilment status refreshes automatically. Carrier location is not live GPS tracking.</p>
      <form className="flex mt-4" onSubmit={track} style={{ marginTop: 32 }}>
        <input className="input" placeholder="Order or tracking ID" value={orderNumber} onChange={e => setOrderNumber(e.target.value)} style={{ flex: 1 }}/>
        <button className="btn btn-primary" disabled={loading}>{loading ? '…' : 'Track'}</button>
      </form>
      {err && <div className="alert alert-error mt-4">{err}</div>}
      {data && <div style={{ marginTop: 40 }}>
        <p><strong>Order:</strong> {data.order_number}</p>
        <p><strong>Status:</strong> {label(data.status)}</p>
        {data.tracking_number && <p><strong>Tracking:</strong> {data.tracking_carrier} — {data.tracking_number}</p>}
        {data.estimated_delivery && <p><strong>Estimated delivery:</strong> {String(data.estimated_delivery).slice(0, 10)}</p>}
        <h3 style={{ marginTop: 32 }}>Status History</h3>
        <ul className="timeline">{(data.history || []).map((entry, index) => (
          <li key={entry.id || index} className={index < data.history.length - 1 ? 'done' : ''}>
            <strong>{label(entry.status)}</strong>{entry.note && <span> — {entry.note}</span>}
            <br/><small>{new Date(entry.created_at).toLocaleString()}</small>
          </li>
        ))}</ul>
      </div>}
    </div>
  );
}
