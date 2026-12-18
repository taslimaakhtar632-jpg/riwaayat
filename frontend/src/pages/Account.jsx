import api from '../api/client';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatDay, formatDateTime, PRE_ORDER_STEPS } from '../utils/dates';
import { ordersApi } from '../api/orders';
import { authApi } from '../api/auth';
import { preOrdersApi } from '../api/extra';
import { useAuth } from '../context/AuthContext';

export default function Account() {
  const { user, refresh } = useAuth();
  const [orders, setOrders] = useState([]);
  const [preOrders, setPreOrders] = useState([]);
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'orders');
  const [poError, setPoError] = useState('');
  const [profile, setProfile] = useState({ full_name: '', phone: '', country: '', city: '' });
  const [msg, setMsg] = useState('');
  const [marketing,setMarketing]=useState(null),[prefError,setPrefError]=useState(''),[prefBusy,setPrefBusy]=useState(false);
  useEffect(()=>{if(user?.role==='customer')api.get('/preferences').then(r=>setMarketing(r.data.product_updates)).catch(()=>setPrefError('Could not load email preferences.'));},[user?.role]);
  async function changeMarketing(value){setPrefBusy(true);setPrefError('');try{const r=await api.put('/preferences',{product_updates:value});setMarketing(r.data.product_updates);setMsg('Email preferences saved.');}catch(e){setPrefError(e.response?.data?.error||'Could not save preference.');}finally{setPrefBusy(false)}}
  useEffect(()=>{if(tab==='preorders'&&params.get('po'))document.getElementById('po-'+params.get('po'))?.scrollIntoView({block:'center'});},[tab,params,preOrders]);

  useEffect(() => {
    ordersApi.list().then(d => setOrders(d.orders || [])).catch(() => {});
    loadPreOrders();
    if (user) setProfile({
      full_name: user.full_name || '',
      phone: user.phone || '',
      country: user.country || '',
      city: user.city || '',
    });
  }, [user]);

  useEffect(()=>{const po=params.get('po'),token=params.get('token');if(!po||!token)return;let active=true;api.post(`/installments/${po}/capture`,{order_id:token}).then(()=>{if(active){setMsg('Pre-order payment confirmed.');loadPreOrders();}}).catch(e=>{if(active)setPoError(e.response?.data?.error||'Could not confirm payment. Retry from the pre-order card.');});return()=>{active=false};},[params]);
  function loadPreOrders() {
    return preOrdersApi.mine().then(d => setPreOrders(d.pre_orders || [])).catch(() => {});
  }

  useEffect(() => { if (params.get('tab')) setTab(params.get('tab')); }, [params]);

  async function cancelPreOrder(item) {
    if (!window.confirm(`Cancel pre-order PO-${item.id} for ${item.product_name}?`)) return;
    setPoError('');
    try { await preOrdersApi.cancel(item.id); await loadPreOrders(); }
    catch (e) { setPoError(e.response?.data?.error || 'Could not cancel this pre-order.'); }
  }

  async function saveProfile(e) {
    e.preventDefault();
    await authApi.updateProfile(profile);
    await refresh();
    setMsg('Profile updated');
  }

  return (
    <div className="container section">
      <h2>My Account</h2>
      <p className="muted">{user?.email || user?.phone} · {user?.role}</p>

      <div className="flex mt-4" style={{ marginBottom: 32 }}>
        <button className={`btn ${tab === 'orders' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('orders')}>Orders</button>
        <button className={`btn ${tab === 'preorders' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('preorders')}>Pre-orders</button>
        <button className={`btn ${tab === 'profile' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('profile')}>Profile</button>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}

      {tab === 'orders' && (
        orders.length === 0 ? (
          <p className="muted">No orders yet. <Link to="/shop">Start shopping</Link></p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left' }}>
                <th style={{ padding: 12 }}>Order / Tracking ID</th>
                <th>Date</th>
                <th>Status</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map(o => (
                <tr key={o.id} style={{ borderBottom: '1px solid var(--line)' }}>
                  <td style={{ padding: 12 }}><Link to={`/track-order/${encodeURIComponent(o.order_number)}`}>{o.order_number}</Link>{o.tracking_number&&<div><small>Carrier ID: <Link to={`/track-order/${encodeURIComponent(o.order_number)}`}>{o.tracking_number}</Link></small></div>}</td>
                  <td>{new Date(o.created_at).toLocaleDateString()}</td>
                  <td>{o.status}</td>
                  <td>${Number(o.total_usd).toFixed(2)}</td>
                  <td>
                    <Link to={`/track-order/${o.order_number}`}>Track</Link>
                    {' · '}
                    <Link to={`/order/${o.id}`}>View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      )}

      {tab === 'preorders' && (
        preOrders.length === 0 ? (
          <p className="muted">No pre-order requests yet. <Link to="/shop?stock=pre-order">Explore made-to-order pieces</Link></p>
        ) : (
          <div className="po-list">
            {poError && <div className="alert alert-error">{poError}</div>}
            {preOrders.map(item => <PreOrderCard key={item.id} item={item} onCancel={() => cancelPreOrder(item)} onPaid={loadPreOrders} />)}
          </div>
        )
      )}

      {tab === 'profile' && (
        <><form className="form-stack" onSubmit={saveProfile}>
          {['full_name','phone','country','city'].map(f => (
            <div key={f}>
              <label className="label">{f.replace('_', ' ')}</label>
              <input className="input" value={profile[f]} onChange={e => setProfile(p => ({ ...p, [f]: e.target.value }))} />
            </div>
          ))}
          <button className="btn btn-primary">Save Profile</button>
        </form>{user?.role==='customer'&&<section className="po-card" style={{marginTop:24}}><h3>Product announcement emails</h3><p>Get an email whenever a new product is approved and published. You can turn this off anytime. Your order and service notifications are separate.</p>{prefError&&<p className="alert alert-error">{prefError}</p>}<label><input type="checkbox" checked={Boolean(marketing)} disabled={marketing===null||prefBusy} onChange={e=>changeMarketing(e.target.checked)}/> Email me about new products</label></section>}</>
      )}
    </div>
  );
}

function PreOrderCard({ item, onCancel, onPaid }) {
  const cancelled = item.status === 'cancelled';
  const current = PRE_ORDER_STEPS.findIndex(([key]) => key === item.status);
  const history = item.history || [];
  return (
    <div id={`po-${item.id}`} className={`po-card ${cancelled ? 'is-cancelled' : ''}`}>
      <div className="po-head">
        {item.primary_image && <img src={item.primary_image} alt="" />}
        <div className="po-info">
          <Link to={`/product/${item.product_id}`} className="po-name">{item.product_name}</Link>
          <span className="muted"><Link to={`/account?tab=preorders&po=${item.id}`}>PO-{item.id}</Link> · {item.qty} pc{item.size ? ` · size ${item.size}` : ''} · {item.vendor_name}</span>
          {item.notes && <span className="muted">Note: {item.notes}</span>}
        </div>
        <div className="po-eta">
          <span className="label" style={{ margin: 0 }}>Expected delivery</span>
          <strong>{cancelled ? '—' : item.expected_date ? formatDay(item.expected_date) : 'To be confirmed'}</strong>
        </div>
      </div>
      {cancelled ? (
        <p className="po-cancelled">This pre-order was cancelled.</p>
      ) : (
        <ol className="po-steps">
          {PRE_ORDER_STEPS.map(([key, label], index) => {
            const reached = history.find(h => h.status === key);
            return (
              <li key={key} className={index < current ? 'done' : index === current ? 'current' : ''}>
                <span className="dot" />
                <span className="step-label">{label}</span>
                {reached && <span className="step-date">{formatDateTime(reached.created_at)}</span>}
              </li>
            );
          })}
        </ol>
      )}
      {!cancelled && <Installments item={item} onPaid={onPaid}/>}
      {item.status === 'reserved' && !item.installment_mode && (
        <button type="button" className="btn btn-ghost" style={{ fontSize: 13 }} onClick={onCancel}>Cancel request</button>
      )}
    </div>
  );
}

function Installments({item,onPaid}){const [config,setConfig]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);useEffect(()=>{api.get('/payment/config').then(r=>setConfig(r.data)).catch(()=>setError('Payment options unavailable.'));},[]);const total=Number(item.total_usd),paid=Number(item.paid_usd||0),remaining=Math.max(0,total-paid);const count=Number(item.paid_installments||0),eligible=count===0&&item.status==='reserved'||count===1&&item.status==='ready';async function pay(method){setBusy(true);setError('');try{const {data}=await api.post(`/installments/${item.id}/start`,{method});if(data.test||data.approved){if(data.test&&!window.confirm(`Simulate USD ${data.amount}? No real money will move.`))return;await api.post(`/installments/${item.id}/capture`,{order_id:data.order_id});await onPaid();}else if(data.approval_url){window.location.assign(data.approval_url);}else throw new Error('Payment approval is not available. Contact support.');}catch(e){setError(e.response?.data?.error||e.message||'Payment failed.');}finally{setBusy(false)}}if(item.total_usd==null)return <div className="rw-installment">Legacy pre-order: <Link to="/support">contact support</Link> to confirm the original price.</div>;return <div className="rw-installment"><strong>50% deposit / remaining balance</strong><p>Product total USD {total.toFixed(2)} · Paid USD {paid.toFixed(2)} · Remaining USD {remaining.toFixed(2)} {item.installment_mode?`(${item.installment_mode})`:''}</p>{error&&<p className="alert alert-error">{error}</p>}{count>=2?<strong>Fully paid</strong>:!eligible?<p>Remaining payment becomes available when the vendor marks the product ready.</p>:<div className="flex">{config?.paypal_configured&&(!item.installment_mode||item.installment_mode===config.paypal_mode)&&<button disabled={busy} className="btn btn-primary" onClick={()=>pay('paypal')}>Pay {count?'remaining balance':'50% deposit'} via PayPal</button>}{config?.test_mode&&(!item.installment_mode||item.installment_mode==='test')&&<button disabled={busy} className="btn btn-outline" onClick={()=>pay('test')}>Test payment — no real money</button>}</div>}</div>}
