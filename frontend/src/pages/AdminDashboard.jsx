import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatDay } from '../utils/dates';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import '../styles/admin.css';
import PeriodSummary from '../components/PeriodSummary';
import NotificationBell from '../components/NotificationBell';

const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value || 0));
const number = (value) => new Intl.NumberFormat('en-US').format(Number(value || 0));
const date = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const titleCase = (value = '') => String(value).replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'grid', group: 'Workspace' },
  { id: 'orders', label: 'Orders', icon: 'box', group: 'Workspace' },
  { id: 'payments', label: 'Payments', icon: 'wallet', group: 'Workspace' },
  { id: 'products', label: 'Products', icon: 'tag', group: 'Catalogue' },
  { id: 'preorders', label: 'Pre-orders', icon: 'clock', group: 'Catalogue' },
  { id: 'customers', label: 'Customers', icon: 'users', group: 'People' },
  { id: 'vendors', label: 'Vendors', icon: 'store', group: 'People' },
  { id: 'insights', label: 'Insights', icon: 'chart', group: 'Reports' },
  { id: 'uat-survey', label: 'UAT Survey', icon: 'chart', group: 'Reports' },
];

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v9"/></>,
    tag: <><path d="M20.5 13 13 20.5a2.1 2.1 0 0 1-3 0L3.5 14V3.5H14l6.5 6.5a2.1 2.1 0 0 1 0 3Z"/><circle cx="8" cy="8" r="1.2"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></>,
    users: <><path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="7" r="3.5"/><path d="M17 4.2a3.5 3.5 0 0 1 0 6.7M21 20v-1.5a4 4 0 0 0-2.8-3.8"/></>,
    store: <><path d="M3 10.5V21h18V10.5M2 10.5 4.5 4h15l2.5 6.5"/><path d="M2 10.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 21v-6h6v6"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 5-6"/><path d="M16 7h3v3"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    chevron: <path d="m8 10 4 4 4-4"/>,
    external: <><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></>,
    wallet: <><rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16.5 15h1.5"/><path d="M6 6V5a2 2 0 0 1 2-2h9"/></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></>,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    'image-plus': <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21M16 3v6M13 6h6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.grid}</svg>;
}

function Status({ value }) {
  const normalized = String(value || 'unknown').toLowerCase().replace(/\s+/g, '-');
  return <span className={`rw-status is-${normalized}`}>{titleCase(value || 'Unknown')}</span>;
}

const isTestOrder = (order) => String(order?.paypal_order_id || '').startsWith('TEST-');
function TestChip() { return <span className="rw-test-chip" title="Simulated PayPal payment — no real money">TEST</span>; }

function Empty({ title, copy }) {
  return <div className="rw-empty"><span className="rw-empty-icon"><Icon name="box" size={23}/></span><strong>{title}</strong><p>{copy}</p></div>;
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [active, setActive] = useState('overview');
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [products, setProducts] = useState([]);
  const [preOrders, setPreOrders] = useState([]);
  const [insights, setInsights] = useState(null);
  const [aiInsights, setAiInsights] = useState(null);
  const [payments, setPayments] = useState(null);
  const [uatSurvey, setUatSurvey] = useState(null);
  const knownPayments = useRef(null);
  const [preOrderFilter, setPreOrderFilter] = useState('all');
  const knownPreOrders = useRef(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [paymentFilter,setPaymentFilter]=useState('all');
  const [orderFrom,setOrderFrom]=useState(''),[orderTo,setOrderTo]=useState('');
  const [approvalFilter,setApprovalFilter]=useState('all'),[productVendor,setProductVendor]=useState('all');
  const [savingId, setSavingId] = useState(null);

  const loadDashboard = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError('');
    const jobs = await Promise.allSettled([
      api.get('/admin/dashboard'),
      api.get('/admin/orders'),
      api.get('/admin/users'),
      api.get('/admin/vendors'),
      api.get('/products/review-list'),
      api.get('/pre-orders'),
      api.get('/admin/behavior'),
      api.get('/admin/ai-insights'),
      api.get('/admin/payments'),
      api.get('/admin/uat-survey'),
    ]);
    const [s, o, u, v, p, po, b, ai, pay, uat] = jobs;
    if (s.status === 'fulfilled') setSummary(s.value.data);
    if (o.status === 'fulfilled') setOrders(o.value.data.orders || []);
    if (u.status === 'fulfilled') setUsers(u.value.data.users || []);
    if (v.status === 'fulfilled') setVendors(v.value.data.vendors || []);
    if (p.status === 'fulfilled') setProducts(p.value.data.items || []);
    if (po.status === 'fulfilled') {
      const list = po.value.data.pre_orders || [];
      setPreOrders(list);
      knownPreOrders.current = Math.max(0, ...list.map((item) => Number(item.id)));
    }
    if (b.status === 'fulfilled') setInsights(b.value.data);
    if (ai.status === 'fulfilled') setAiInsights(ai.value.data);
    if (pay.status === 'fulfilled') { setPayments(pay.value.data); knownPayments.current = pay.value.data.summary?.count ?? 0; }
    if (uat.status === 'fulfilled') setUatSurvey(uat.value.data);
    const failures = jobs.filter((j) => j.status === 'rejected');
    if (s.status === 'rejected') {
      const status = s.reason?.response?.status;
      setError(status === 401 || status === 403
        ? 'Administrator access is required. Sign in with an account whose role is admin.'
        : (s.reason?.response?.data?.message || 'The dashboard could not load. Check that the backend is running.'));
    } else if (failures.length) {
      setNotice('Some optional sections could not be loaded. The available dashboard data is still shown.');
    } else {
      setNotice('');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  // Keep pre-orders live: check for new requests every 20 seconds so a
  // customer's pre-order shows up without reloading the page.
  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    const timer = setInterval(async () => {
      try {
        const [po, s, pay, o] = await Promise.all([api.get('/pre-orders'), api.get('/admin/dashboard'), api.get('/admin/payments'), api.get('/admin/orders')]);
        const payCount = pay.data.summary?.count ?? 0;
        if (knownPayments.current !== null && payCount > knownPayments.current) {
          const latest = pay.data.transactions?.[0];
          setNotice(`New ${latest?.mode === 'test' ? 'test ' : ''}payment received: ${money(latest?.amount_usd)} for ${latest?.order_number || 'an order'}.`);
        }
        knownPayments.current = payCount;
        setPayments(pay.data);
        setOrders(o.data.orders || []);
        const list = po.data.pre_orders || [];
        const newest = Math.max(0, ...list.map((item) => Number(item.id)));
        if (knownPreOrders.current !== null && newest > knownPreOrders.current) {
          const fresh = list.filter((item) => Number(item.id) > knownPreOrders.current).length;
          setNotice(`${fresh} new pre-order request${fresh > 1 ? 's' : ''} received.`);
        }
        knownPreOrders.current = newest;
        setPreOrders(list);
        setSummary(s.data);
      } catch { /* offline or signed out: try again next tick */ }
    }, 20000);
    return () => clearInterval(timer);
  }, [user?.role]);
  useEffect(() => { setQuery(''); }, [active]);

  const [searchedOrders,setSearchedOrders]=useState(null),[searchOrderError,setSearchOrderError]=useState('');
  const searchOrders=useCallback(async()=>{try{const r=await api.get('/admin/orders',{params:{q:query,status:orderFilter,payment:paymentFilter,from:orderFrom,to:orderTo}});setSearchedOrders(r.data.orders||[]);setSearchOrderError('');}catch(e){setSearchOrderError(e.response?.data?.error||e.response?.data?.message||'Order filter could not be loaded.');}},[query,orderFilter,paymentFilter,orderFrom,orderTo]);
  useEffect(()=>{if(active!=='orders')return;setSearchedOrders(null);setSearchOrderError('');const t=setTimeout(searchOrders,250);const poll=setInterval(searchOrders,20000);return()=>{clearTimeout(t);clearInterval(poll)}},[active,searchOrders]);
  const filteredOrders=searchedOrders||((query||orderFilter!=='all'||paymentFilter!=='all'||orderFrom||orderTo)?[]:orders);
  const filteredUsers = useMemo(() => users.filter((item) =>
    `${item.full_name || ''} ${item.email || ''} ${item.country || ''}`.toLowerCase().includes(query.toLowerCase())
  ), [users, query]);

  const filteredVendors = useMemo(() => vendors.filter((item) =>
    `${item.business_name || ''} ${item.full_name || ''} ${item.email || ''} ${item.origin_country || ''}`.toLowerCase().includes(query.toLowerCase())
  ), [vendors, query]);

  const filteredProducts = useMemo(() => products.filter((item) =>
    (approvalFilter==='all'||item.approval_status===approvalFilter)&&(productVendor==='all'||String(item.vendor_id)===productVendor)&&
    `${item.name || ''} ${item.category || ''} ${item.vendor_name || ''} ${item.origin || ''}`.toLowerCase().includes(query.toLowerCase())
  ), [products, query,approvalFilter,productVendor]);

  const filteredPreOrders = useMemo(() => preOrders.filter((item) =>
    (preOrderFilter === 'all' || item.status === preOrderFilter) &&
    `PO-${item.id} ${item.product_name || ''} ${item.customer_name || ''} ${item.email || ''} ${item.phone || ''} ${item.vendor_name || ''} ${item.status || ''}`.toLowerCase().includes(query.toLowerCase())
  ), [preOrders, query, preOrderFilter]);
  const newPreOrders = preOrders.filter((item) => item.status === 'reserved').length;

  async function updateOrder(order, status, tracking_number, tracking_carrier) {
    setSavingId(`order-${order.id}`);
    try {
      await api.put(`/orders/${order.id}/status`, { status, tracking_number, tracking_carrier, note: `Order status updated to ${status} by administrator.` });
      setNotice(`Order ${order.order_number || order.id} updated.`);
      await loadDashboard(true);await searchOrders();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update this order.');
    } finally { setSavingId(null); }
  }

  async function updatePreOrder(item, status, expected_date) {
    setSavingId(`pre-${item.id}`);
    try {
      await api.patch(`/pre-orders/${item.id}`, { status, expected_date: expected_date || null });
      setNotice(`Pre-order #${item.id} updated.`);
      await loadDashboard(true);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Could not update this pre-order.');
    } finally { setSavingId(null); }
  }

  async function verifyVendor(vendor) {
    setSavingId(`vendor-${vendor.id}`);
    try {
      await api.patch(`/admin/vendors/${vendor.id}/verification`, { is_verified: !Number(vendor.is_verified) });
      setNotice(`${vendor.business_name} verification updated.`);
      await loadDashboard(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update vendor verification.');
    } finally { setSavingId(null); }
  }

  async function reviewProduct(product,decision){
    const reason=decision==='rejected'?window.prompt('Reason for rejection (required):'):'';
    if(decision==='rejected'&&!reason?.trim())return;
    setSavingId(`review-${product.id}`);setError('');
    try{await api.patch(`/products/${product.id}/review`,{decision,reason});await loadDashboard(true);setNotice(`${product.name} ${decision}. Vendor notified.`);}catch(e){setError(e.response?.data?.error||e.response?.data?.message||'Review failed.');}finally{setSavingId(null);}
  }
  async function archiveProduct(product) {
    if (!window.confirm(`Archive “${product.name}”? It will no longer appear in the customer catalogue.`)) return;
    setSavingId(`product-${product.id}`);
    try {
      await api.delete(`/products/${product.id}`);
      setNotice(`${product.name} was archived. You can retain its history without showing it in the storefront.`);
      await loadDashboard(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not archive this product.');
    } finally { setSavingId(null); }
  }

  async function deleteProductPermanently(product) {
    const confirmed = window.confirm(
      `PERMANENTLY DELETE “${product.name}”?\n\nThis cannot be undone. If the product is referenced by an order or pre-order, the server will block deletion to protect customer history.`
    );
    if (!confirmed) return;

    setSavingId(`product-delete-${product.id}`);
    try {
      await api.delete(`/products/${product.id}/permanent`);
      setNotice(`${product.name} was permanently deleted.`);
      await loadDashboard(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not permanently delete this product.');
    } finally { setSavingId(null); }
  }

  async function saveProduct(payload, productId) {
    const key = productId ? `product-${productId}` : 'product-new';
    setSavingId(key);
    try {
      const response = productId
        ? await api.put(`/products/${productId}`, payload)
        : await api.post('/products', payload);
      await loadDashboard(true);
      setNotice(productId ? `${response.data.product?.name || payload.name} was updated.` : `${response.data.product?.name || payload.name} was added to the catalogue.`);
      return true;
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Could not save this product.');
      return false;
    } finally { setSavingId(null); }
  }

  async function uploadProductImage(file) {
    const imageData = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The selected image could not be read.'));
      reader.readAsDataURL(file);
    });
    const response = await api.post('/products/upload-image', { image: imageData });
    return response.data.url;
  }

  function signOut() {
    logout();
    navigate('/login', { replace: true });
  }

  if (user && user.role !== 'admin') {
    return <div className="rw-admin-denied"><div><span className="rw-admin-kicker">RIWAAYAT CONTROL CENTRE</span><h1>Administrator access only</h1><p>This account does not have the administrator role.</p><button className="rw-btn rw-btn-primary" onClick={() => navigate('/')}>Return to store</button></div></div>;
  }

  const navGroups = [...new Set(NAV.map((item) => item.group))];
  const current = NAV.find((item) => item.id === active) || NAV[0];
  const statusCounts = ['pending', 'processing', 'ready', 'shipped', 'delivered'].map((status) => ({ status, count: orders.filter((order) => order.status === status).length }));
  const maxStatus = Math.max(1, ...statusCounts.map((item) => item.count));

  if (loading) return <div className="rw-admin-loading"><div className="rw-loader"/><span>Preparing your control centre…</span></div>;

  return (
    <div className="rw-admin">
      <aside className="rw-sidebar">
        <div className="rw-brand-lockup">
          <div className="rw-brand-mark">R</div>
          <div><strong>riwaayat</strong><span>ADMIN STUDIO</span></div>
        </div>
        <div className="rw-side-caption">MANAGEMENT</div>
        <nav className="rw-side-nav" aria-label="Admin navigation">
          {navGroups.map((group) => (
            <div className="rw-nav-group" key={group}>
              <div className="rw-nav-label">{group}</div>
              {NAV.filter((item) => item.group === group).map((item) => (
                <button key={item.id} className={`rw-nav-item ${active === item.id ? 'active' : ''}`} onClick={() => setActive(item.id)}>
                  <Icon name={item.icon}/><span>{item.label}</span>
                  {item.id === 'orders' && orders.length > 0 && <small>{orders.length}</small>}
                  {item.id === 'preorders' && newPreOrders > 0 && <small className="rw-nav-alert" title="New pre-order requests">{newPreOrders}</small>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="rw-sidebar-bottom">
          <div className="rw-sidebar-note"><span className="rw-note-spark"><Icon name="spark" size={16}/></span><strong>Heritage, beautifully managed.</strong><p>Your store operations, all in one place.</p></div>
          <button className="rw-store-link" onClick={() => navigate('/support')}>Messages & support</button>
          <button className="rw-store-link" onClick={() => navigate('/')}><Icon name="external" size={16}/> View storefront</button>
          <button className="rw-logout" onClick={signOut}><Icon name="logout" size={17}/> Sign out</button>
        </div>
      </aside>

      <div className="rw-admin-main">
        <header className="rw-topbar">
          <div className="rw-topbar-left"><span className="rw-topbar-label">RIWAAYAT / ADMIN</span><span className="rw-topbar-divider">/</span><strong>{current.label}</strong></div>
          <div className="rw-topbar-right">
            <span className="rw-live-dot">Live workspace</span><NotificationBell/>
            <button className="rw-top-icon" onClick={() => loadDashboard(true)} title="Refresh data"><Icon name="refresh" size={17}/></button>
            <div className="rw-user-chip"><span className="rw-avatar">{(user?.full_name || 'A').slice(0, 1).toUpperCase()}</span><span><strong>{user?.full_name || 'Administrator'}</strong><small>Administrator</small></span></div>
          </div>
        </header>

        <main className="rw-content">
          <div className="rw-page-heading">
            <div><span className="rw-admin-kicker">THE RIWAAYAT CONTROL CENTRE</span><h1>{active === 'overview' ? 'Good day, ' + ((user?.full_name || 'Admin').split(' ')[0]) + '.' : current.label}</h1><p>{active === 'overview' ? 'A considered view of your store, from the first order to the final delivery.' : pageDescription(active)}</p></div>
            <div className="rw-heading-actions"><span className="rw-date-pill">{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'long', day: 'numeric' })}</span><button className="rw-btn rw-btn-outline" onClick={() => loadDashboard(true)} disabled={refreshing}><Icon name="refresh" size={15}/>{refreshing ? 'Refreshing…' : 'Refresh data'}</button></div>
          </div>

          {error && <div className="rw-alert rw-alert-error"><span>{error}</span><button onClick={() => setError('')}><Icon name="close" size={16}/></button></div>}
          {notice && <div className="rw-alert rw-alert-note"><span>{notice}</span><button onClick={() => setNotice('')}><Icon name="close" size={16}/></button></div>}

          {active !== 'overview' && active !== 'insights' && active !== 'uat-survey' && <div className="rw-list-toolbar"><label className="rw-search"><Icon name="search" size={17}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${current.label.toLowerCase()}…`}/></label>{active === 'orders' && <select className="rw-select" value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)}><option value="all">All statuses</option>{['pending','processing','ready','shipped','delivered','cancelled','refunded'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select>}</div>}

          {active === 'overview' && <PeriodSummary vendors={vendors}/>}
          {active === 'overview' && <Overview summary={summary} orders={orders} preOrders={preOrders} statusCounts={statusCounts} maxStatus={maxStatus} onNavigate={setActive} />}
          {active==='orders'&&<div className="rw-report-filters"><label className="rw-field"><span>Placed from</span><input type="date" value={orderFrom} onChange={e=>setOrderFrom(e.target.value)}/></label><label className="rw-field"><span>Placed to</span><input type="date" value={orderTo} min={orderFrom} onChange={e=>setOrderTo(e.target.value)}/></label><label className="rw-field"><span>Payment</span><select value={paymentFilter} onChange={e=>setPaymentFilter(e.target.value)}><option value="all">All payments</option>{['unpaid','paid','failed','refunded'].map(v=><option key={v}>{v}</option>)}</select></label><small>Searches all order records; displays up to 500 matches. Use Overview for complete historical sales.</small></div>}
          {active==='products'&&<div className="rw-report-filters"><label className="rw-field"><span>Approval</span><select value={approvalFilter} onChange={e=>setApprovalFilter(e.target.value)}>{['all','pending','approved','rejected','archived'].map(v=><option key={v}>{v}</option>)}</select></label><label className="rw-field"><span>Vendor</span><select value={productVendor} onChange={e=>setProductVendor(e.target.value)}><option value="all">All vendors</option>{vendors.map(v=><option key={v.id} value={v.id}>{v.business_name}</option>)}</select></label></div>}
          {active==='orders'&&searchOrderError&&<p className="rw-alert rw-alert-error">{searchOrderError}</p>}
          {active === 'orders' && <OrdersView orders={filteredOrders} savingId={savingId} onUpdate={updateOrder}/>}
          {active === 'payments' && <><PaymentsView data={payments} query={query}/><InstallmentLedger/></>}
          {active === 'customers' && <CustomersView users={filteredUsers}/>}
          {active === 'vendors' && <VendorsView vendors={filteredVendors} savingId={savingId} onVerify={verifyVendor}/>}
          {active === 'products' && <ProductsView products={filteredProducts} vendors={vendors} savingId={savingId} onReview={reviewProduct} onArchive={archiveProduct} onDeletePermanently={deleteProductPermanently} onSave={saveProduct} onUploadImage={uploadProductImage}/>}
          {active === 'preorders' && <PreOrdersView items={filteredPreOrders} all={preOrders} filter={preOrderFilter} onFilter={setPreOrderFilter} savingId={savingId} onUpdate={updatePreOrder}/>}
          {active === 'insights' && <><AiInsightsPanel data={aiInsights}/><InsightsView insights={insights}/></>}
          {active === 'uat-survey' && <UatSurveyView data={uatSurvey} />}

          <footer className="rw-admin-footer"><span>RIWAAYAT ADMIN STUDIO</span><span>Thoughtfully crafted for a world of heritage textiles.</span></footer>
        </main>
      </div>
    </div>
  );
}

function pageDescription(id) {
  return ({
    orders: 'Review purchases, follow fulfilment and keep every customer informed.',
    payments: 'Every payment received by the store, with the PayPal ID that paid and the transaction ID.',
    products: 'Keep your collection curated, accurate and ready to discover.',
    preorders: 'Follow special requests and pieces currently being prepared.',
    customers: 'A clear view of the people who make the Riwaayat community.',
    vendors: 'Review the artisans and boutiques bringing heritage to your store.',
    insights: 'See how the AI recommender learns from customers, plus the signals shaping demand.',
    'uat-survey': 'Review anonymous user acceptance testing feedback and export real respondent data.',
  })[id] || 'Manage your store with clarity.';
}

function Overview({ summary, orders, preOrders = [], statusCounts, maxStatus, onNavigate }) {
  const waiting = preOrders.filter((item) => item.status === 'reserved');
  const metrics = [
    { label: 'Customers', value: number(summary?.customers), note: 'Registered shoppers', icon: 'users', tone: 'rose' },
    { label: 'Vendors', value: number(summary?.vendors), note: 'Partner boutiques', icon: 'store', tone: 'sand' },
    { label: 'Live products', value: number(summary?.products), note: 'Active catalogue', icon: 'tag', tone: 'sage' },
    { label: 'Paid orders', value: number(summary?.orders), note: 'Successfully paid', icon: 'bag', tone: 'plum' },
  ];
  return <>
    <section className="rw-metric-grid">
      {metrics.map((item) => <article className="rw-metric-card" key={item.label}><div className={`rw-metric-icon ${item.tone}`}><Icon name={item.icon} size={19}/></div><span className="rw-metric-label">{item.label}</span><strong>{item.value}</strong><small>{item.note}</small></article>)}
      <article className="rw-revenue-card"><div><span className="rw-revenue-label">Total paid revenue</span><span className="rw-revenue-period">All-time · USD</span></div><strong>{money(summary?.revenue_usd)}</strong><div className="rw-revenue-foot"><span><Icon name="spark" size={14}/> {Number(summary?.test_revenue_usd) > 0 ? `Includes ${money(summary.test_revenue_usd)} test payments` : 'Based on paid orders'}</span><span className="rw-revenue-decoration">✳</span></div></article>
    </section>

    <section className="rw-panel rw-preorder-overview">
      <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">MADE TO ORDER</span><h2>Pre-order requests</h2><p>{number(summary?.pre_orders_new ?? waiting.length)} new · {number(summary?.pre_orders_open)} open · {number(summary?.pre_orders ?? preOrders.length)} total</p></div><button className="rw-btn rw-btn-soft" onClick={() => onNavigate('preorders')}>Review pre-orders <Icon name="arrow" size={15}/></button></div>
      {preOrders.length ? <div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Request</th><th>Customer</th><th>Qty / size</th><th>Requested</th><th>Expected</th><th>Status</th></tr></thead><tbody>{preOrders.slice(0, 5).map((item) => <tr key={item.id}><td><strong className="rw-order-number">PO-{item.id}</strong><small className="rw-cell-muted">{item.product_name}</small></td><td><span className="rw-cell-primary">{item.customer_name}</span><small className="rw-cell-muted">{item.email || item.phone || ''}</small></td><td>{number(item.qty)}{item.size ? ` · ${item.size}` : ''}</td><td>{date(item.created_at)}</td><td>{item.expected_date ? formatDay(item.expected_date) : '—'}</td><td><Status value={item.status}/></td></tr>)}</tbody></table></div> : <Empty title="No pre-orders yet" copy="When a customer pre-orders a made-to-order piece it appears here straight away."/>}
    </section>

    <section className="rw-overview-grid">
      <article className="rw-panel rw-order-panel">
        <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">FULFILMENT</span><h2>Order pulse</h2><p>Current orders by fulfilment stage</p></div><button className="rw-text-link" onClick={() => onNavigate('orders')}>View orders <Icon name="arrow" size={15}/></button></div>
        {orders.length ? <div className="rw-order-pulse">{statusCounts.map((item) => <div className="rw-pulse-row" key={item.status}><span>{titleCase(item.status)}</span><div className="rw-pulse-track"><i style={{ width: `${(item.count / maxStatus) * 100}%` }}/></div><strong>{item.count}</strong></div>)}<div className="rw-pulse-total"><span>Total orders in system</span><strong>{number(orders.length)}</strong></div></div> : <Empty title="Your first order is on its way" copy="Once customers place orders, their fulfilment progress will appear here."/>}
      </article>
      <article className="rw-panel rw-top-products">
        <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">CUSTOMER FAVOURITES</span><h2>Top products</h2><p>Best-selling active pieces</p></div><button className="rw-icon-link" onClick={() => onNavigate('products')} aria-label="View products"><Icon name="arrow"/></button></div>
        {(summary?.top_products || []).length ? <div className="rw-top-list">{summary.top_products.map((item, index) => <div className="rw-top-product" key={item.id}><span className="rw-rank">0{index + 1}</span><div className="rw-product-thumb">{item.primary_image ? <img src={item.primary_image} alt=""/> : <Icon name="tag" size={18}/>}</div><div className="rw-top-product-info"><strong>{item.name}</strong><small>{number(item.total_sold)} sold</small></div><b>{money(item.price_usd)}</b></div>)}</div> : <Empty title="No sales data yet" copy="Top products will appear after your first completed sales."/>}
      </article>
    </section>

    <section className="rw-panel rw-recent-panel">
      <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">LATEST ACTIVITY</span><h2>Recent orders</h2><p>The latest purchases from your customers</p></div><button className="rw-btn rw-btn-soft" onClick={() => onNavigate('orders')}>All orders <Icon name="arrow" size={15}/></button></div>
      {orders.length ? <div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Payment</th><th>Fulfilment</th><th>Total</th></tr></thead><tbody>{orders.slice(0, 6).map((order) => <tr key={order.id}><td><strong className="rw-order-number">{order.order_number || `#${order.id}`}</strong></td><td><span className="rw-cell-primary">{order.customer_name || 'Customer'}</span><small className="rw-cell-muted">{order.customer_email || ''}</small></td><td>{date(order.created_at)}</td><td><Status value={order.payment_status}/>{isTestOrder(order) && <TestChip/>}</td><td><Status value={order.status}/></td><td className="rw-money-cell">{money(order.total_usd)}</td></tr>)}</tbody></table></div> : <Empty title="No orders to show" copy="New customer purchases will be listed here."/>}
    </section>
  </>;
}

function OrdersView({ orders, savingId, onUpdate }) {
  return <section className="rw-panel rw-table-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">SALES & FULFILMENT</span><h2>Order management</h2><p>{number(orders.length)} matching orders</p></div></div>{orders.length ? <div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Order details</th><th>Customer</th><th>Placed</th><th>Payment</th><th>Total</th><th>Tracking carrier / number</th><th>Fulfilment status</th><th>Update</th></tr></thead><tbody>{orders.map((order) => <OrderRow key={order.id} order={order} saving={savingId === `order-${order.id}`} onUpdate={onUpdate}/>)}</tbody></table></div> : <Empty title="No matching orders" copy="Try another search or status filter. Orders will appear here as customers check out."/>}</section>;
}

function OrderRow({ order, saving, onUpdate }) {
  const [status, setStatus] = useState(order.status || 'pending');
  const [carrier, setCarrier] = useState(order.tracking_carrier || '');
  const [tracking, setTracking] = useState(order.tracking_number || '');
  useEffect(() => { setStatus(order.status || 'pending'); setCarrier(order.tracking_carrier || ''); setTracking(order.tracking_number || ''); }, [order.status, order.tracking_carrier, order.tracking_number]);
  const changed = status !== order.status || carrier !== (order.tracking_carrier || '') || tracking !== (order.tracking_number || '');
  return <tr><td><strong className="rw-order-number">{order.order_number || `#${order.id}`}</strong><small className="rw-cell-muted">ID {order.id}</small></td><td><span className="rw-cell-primary">{order.customer_name || 'Customer'}</span><small className="rw-cell-muted">{order.customer_email || order.customer_phone || ''}</small></td><td>{date(order.created_at)}</td><td><Status value={order.payment_status}/>{isTestOrder(order) && <TestChip/>}</td><td className="rw-money-cell">{money(order.total_usd)}</td><td><input aria-label={`Carrier for order ${order.id}`} className="rw-inline-select" placeholder="Carrier" value={carrier} onChange={e => setCarrier(e.target.value)}/><input aria-label={`Tracking number for order ${order.id}`} className="rw-inline-select" placeholder="Tracking number" value={tracking} onChange={e => setTracking(e.target.value)}/></td><td><select className="rw-inline-select" value={status} onChange={(e) => setStatus(e.target.value)}>{['pending','processing','ready','shipped','delivered'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></td><td><button className="rw-small-action" disabled={saving || !changed} onClick={() => onUpdate(order, status, tracking, carrier)}>{saving ? 'Saving…' : 'Save'}</button></td></tr>;
}

function CustomersView({ users }) {
  return <section className="rw-panel rw-table-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">COMMUNITY</span><h2>Customer directory</h2><p>{number(users.length)} matching accounts</p></div></div>{users.length ? <div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Customer</th><th>Role</th><th>Country</th><th>Joined</th><th>Account</th></tr></thead><tbody>{users.map((item) => <tr key={item.id}><td><div className="rw-person-cell"><span className="rw-avatar rw-avatar-small">{(item.full_name || 'C').slice(0,1).toUpperCase()}</span><span><strong className="rw-cell-primary">{item.full_name || 'Unnamed customer'}</strong><small className="rw-cell-muted">{item.email}</small></span></div></td><td>{titleCase(item.role)}</td><td>{item.country || '—'}</td><td>{date(item.created_at)}</td><td><Status value={Number(item.is_active) ? 'active' : 'inactive'}/></td></tr>)}</tbody></table></div> : <Empty title="No customer accounts found" copy="Registered customers will appear in this directory."/>}</section>;
}

function VendorsView({ vendors, savingId, onVerify }) {
  return <section className="rw-panel rw-table-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">PARTNER NETWORK</span><h2>Vendor directory</h2><p>{number(vendors.length)} registered vendor partners</p></div></div>{vendors.length ? <div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Business</th><th>Contact</th><th>Origin</th><th>Rating</th><th>Verification</th><th>Action</th></tr></thead><tbody>{vendors.map((vendor) => <tr key={vendor.id}><td><div className="rw-person-cell">{vendor.logo_url ? <img className="rw-vendor-logo" src={vendor.logo_url} alt=""/> : <span className="rw-avatar rw-avatar-small">{(vendor.business_name || 'V').slice(0,1).toUpperCase()}</span>}<span><strong className="rw-cell-primary">{vendor.business_name}</strong><small className="rw-cell-muted">Vendor #{vendor.id}</small></span></div></td><td><span className="rw-cell-primary">{vendor.full_name || '—'}</span><small className="rw-cell-muted">{vendor.email || ''}</small></td><td>{vendor.origin_country || '—'}</td><td>{Number(vendor.rating || 0).toFixed(1)} / 5</td><td><Status value={Number(vendor.is_verified) ? 'verified' : 'pending'}/></td><td><button className="rw-small-action" disabled={savingId === `vendor-${vendor.id}`} onClick={() => onVerify(vendor)}>{savingId === `vendor-${vendor.id}` ? 'Saving…' : Number(vendor.is_verified) ? 'Remove verification' : 'Verify vendor'}</button></td></tr>)}</tbody></table></div> : <Empty title="No vendor partners found" copy="Vendor profiles will appear here after registration."/>}</section>;
}

function ProductsView({ products, vendors, savingId, onReview, onArchive, onDeletePermanently, onSave, onUploadImage }) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const openCreate = () => { setEditingProduct(null); setEditorOpen(true); };
  const openEdit = (product) => { setEditingProduct(product); setEditorOpen(true); };
  const closeEditor = () => { setEditorOpen(false); setEditingProduct(null); };

  return <>
    <section className="rw-panel rw-table-panel">
      <div className="rw-panel-head rw-products-panel-head">
        <div><span className="rw-panel-eyebrow">COLLECTION MANAGEMENT</span><h2>Product catalogue</h2><p>{number(products.length)} matching products</p></div>
        <button className="rw-btn rw-btn-primary rw-add-product" onClick={openCreate}><Icon name="plus" size={16}/> Add new product</button>
      </div>
      {products.length ? <div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Product</th><th>Collection</th><th>Vendor</th><th>Price</th><th>Stock</th><th>Sold</th><th>Approval</th><th>Action</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}>
        <td><div className="rw-product-cell">{product.primary_image ? <img src={product.primary_image} alt={product.name}/> : <span className="rw-product-thumb"><Icon name="tag" size={17}/></span>}<span><strong className="rw-cell-primary">{product.name}</strong><small className="rw-cell-muted">Product #{product.id}</small></span></div></td>
        <td>{titleCase(product.category)}<small className="rw-cell-muted">{product.subcategory || ''}</small></td>
        <td>{product.vendor_name || '—'}</td>
        <td className="rw-money-cell">{money(product.price_usd)}</td>
        <td><Status value={product.stock_status}/><small className="rw-cell-muted">{number(product.stock_qty)} units</small></td>
        <td>{number(product.total_sold)}</td><td><Status value={product.approval_status}/>{product.rejection_reason&&<small className="rw-cell-muted">{product.rejection_reason}</small>}</td>
        <td><div className="rw-product-actions">{product.approval_status==='pending'&&<><button className="rw-small-action rw-approve-action" disabled={savingId===`review-${product.id}`} onClick={()=>onReview(product,'approved')}>Approve</button><button className="rw-small-action danger" disabled={savingId===`review-${product.id}`} onClick={()=>onReview(product,'rejected')}>Reject</button></>}<button className="rw-small-action" onClick={() => openEdit(product)}>Edit</button><button className="rw-small-action danger" disabled={savingId === `product-${product.id}` || savingId === `product-delete-${product.id}`} onClick={() => onArchive(product)}>{savingId === `product-${product.id}` ? 'Archiving…' : 'Archive'}</button><button className="rw-small-action rw-permanent-delete" title="Permanently delete this product" aria-label={`Permanently delete ${product.name}`} disabled={savingId === `product-${product.id}` || savingId === `product-delete-${product.id}`} onClick={() => onDeletePermanently(product)}>{savingId === `product-delete-${product.id}` ? 'Deleting…' : 'Delete'}</button></div></td>
      </tr>)}</tbody></table></div> : <Empty title="No products found" copy="Try another search or add a new piece to your collection."/>}
    </section>
    {editorOpen && <ProductEditor product={editingProduct} vendors={vendors} saving={savingId === 'product-new' || (editingProduct && savingId === `product-${editingProduct.id}`)} onClose={closeEditor} onSave={onSave} onUploadImage={onUploadImage}/>}
  </>;
}

function ProductEditor({ product, vendors, saving, onClose, onSave, onUploadImage }) {
  const [form, setForm] = useState({
    name: '', category: 'pakistani', subcategory: '', vendor_id: vendors[0]?.id ? String(vendors[0].id) : '',
    price_usd: '', stock_qty: '0', stock_status: 'in-stock', fabric: '', origin: 'Pakistan',
    description: '', sizes: '', primary_image: '', is_featured: false,
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formError, setFormError] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!product) {
      setForm({
        name: '', category: 'pakistani', subcategory: '', vendor_id: vendors[0]?.id ? String(vendors[0].id) : '',
        price_usd: '', stock_qty: '0', stock_status: 'in-stock', fabric: '', origin: 'Pakistan',
        description: '', sizes: '', primary_image: '', is_featured: false,
      });
      setImagePreview('');
    } else {
      setForm({
        name: product.name || '', category: product.category || 'pakistani', subcategory: product.subcategory || '',
        vendor_id: String(product.vendor_id || ''), price_usd: String(product.price_usd ?? ''),
        stock_qty: String(product.stock_qty ?? 0), stock_status: product.stock_status || 'in-stock',
        fabric: product.fabric || '', origin: product.origin || '', description: product.description || '',
        sizes: Array.isArray(product.sizes) ? product.sizes.join(', ') : (typeof product.sizes === 'string' ? product.sizes.replace(/[\[\]"]/g, '') : ''),
        primary_image: product.primary_image || '', is_featured: Boolean(Number(product.is_featured)),
      });
      setImagePreview(product.primary_image || '');
    }
    setImageFile(null);
    setFormError('');
  }, [product, vendors]);

  function update(field, value) { setForm((current) => ({ ...current, [field]: value })); }

  useEffect(() => () => {
    if (imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  function chooseImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('Please choose a JPG, PNG or WebP image.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Image size must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    setFormError('');
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    if (!vendors.length) { setFormError('Add a vendor account before creating a product.'); return; }
    if (!form.vendor_id) { setFormError('Please select a vendor.'); return; }
    setUploading(Boolean(imageFile));
    try {
      let primary_image = form.primary_image.trim();
      if (imageFile) primary_image = await onUploadImage(imageFile);
      const payload = {
        name: form.name.trim(), category: form.category, subcategory: form.subcategory.trim(),
        vendor_id: Number(form.vendor_id), price_usd: Number(form.price_usd), stock_qty: Number(form.stock_qty),
        stock_status: form.stock_status, fabric: form.fabric.trim(), origin: form.origin.trim(),
        description: form.description.trim(), sizes: form.sizes.split(',').map((item) => item.trim()).filter(Boolean),
        primary_image, is_featured: form.is_featured,
      };
      const saved = await onSave(payload, product?.id);
      if (saved) onClose();
      else setFormError('The product could not be saved. Review the message above and try again.');
    } catch (error) {
      setFormError(error.response?.data?.message || error.message || 'The product image could not be uploaded.');
    } finally { setUploading(false); }
  }

  return <div className="rw-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !uploading) onClose(); }}>
    <section className="rw-product-modal" role="dialog" aria-modal="true" aria-labelledby="rw-product-modal-title">
      <header className="rw-product-modal-header">
        <div className="rw-modal-emblem"><Icon name="tag" size={21}/></div>
        <div><span className="rw-modal-kicker">RIWAAYAT COLLECTION STUDIO</span><h2 id="rw-product-modal-title">{product ? 'Edit product' : 'Add a new product'}</h2><p>Present every detail with the care your collection deserves.</p></div>
        <button type="button" className="rw-modal-close" onClick={onClose} disabled={saving || uploading} aria-label="Close product form"><Icon name="close"/></button>
      </header>
      <form className="rw-product-form" onSubmit={submit}>
        <div className="rw-product-form-grid">
          <aside className="rw-image-editor">
            <span className="rw-form-section-label">PRODUCT PHOTOGRAPHY</span>
            <div className={`rw-image-preview ${imagePreview ? 'has-image' : ''}`}>
              {imagePreview ? <img src={imagePreview} alt="Product preview"/> : <div><span className="rw-image-preview-icon"><Icon name="bag" size={27}/></span><strong>Your product image</strong><small>Choose a clear, portrait product photograph</small></div>}
            </div>
            <label className="rw-upload-button"><Icon name="image-plus" size={16}/> Choose image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage}/></label>
            <small className="rw-upload-hint">JPG, PNG or WebP · up to 5 MB</small>
            <div className="rw-form-divider"/>
            <label className="rw-field"><span>Or use an image URL</span><input type="url" value={form.primary_image} onChange={(e) => { update('primary_image', e.target.value); if (!imageFile) setImagePreview(e.target.value); }} placeholder="https://example.com/product.jpg"/></label>
            <div className="rw-featured-toggle"><span><strong>Featured piece</strong><small>Highlight this item in featured collections.</small></span><input type="checkbox" checked={form.is_featured} onChange={(e) => update('is_featured', e.target.checked)}/></div>
          </aside>
          <div className="rw-product-fields">
            <div className="rw-form-section-heading"><span className="rw-form-section-label">THE DETAILS</span><p>Required fields are marked with an asterisk.</p></div>
            <label className="rw-field"><span>Product name *</span><input required maxLength="200" value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="e.g. Noor Embroidered Lawn Suit"/></label>
            <div className="rw-field-row">
              <label className="rw-field"><span>Collection *</span><select required value={form.category} onChange={(e) => update('category', e.target.value)}><option value="pakistani">Pakistani</option><option value="jamdani">Jamdani Sarees</option></select></label>
              <label className="rw-field"><span>Subcategory</span><input maxLength="64" value={form.subcategory} onChange={(e) => update('subcategory', e.target.value)} placeholder="Formal, casual…"/></label>
            </div>
            <label className="rw-field"><span>Vendor / boutique *</span><select required value={form.vendor_id} onChange={(e) => update('vendor_id', e.target.value)}><option value="">Select a vendor</option>{vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.business_name}</option>)}</select></label>
            <div className="rw-field-row">
              <label className="rw-field"><span>Price (USD) *</span><div className="rw-input-prefix"><span>$</span><input required type="number" min="0" step="0.01" value={form.price_usd} onChange={(e) => update('price_usd', e.target.value)} placeholder="185.00"/></div></label>
              <label className="rw-field"><span>Stock quantity *</span><input required type="number" min="0" step="1" value={form.stock_qty} onChange={(e) => update('stock_qty', e.target.value)} placeholder="20"/></label>
            </div>
            <div className="rw-field-row">
              <label className="rw-field"><span>Stock status</span><select value={form.stock_status} onChange={(e) => update('stock_status', e.target.value)}><option value="in-stock">In stock</option><option value="pre-order">Pre-order</option><option value="sold-out">Sold out</option></select></label>
              <label className="rw-field"><span>Fabric</span><input maxLength="80" value={form.fabric} onChange={(e) => update('fabric', e.target.value)} placeholder="Lawn, chiffon…"/></label>
            </div>
            <div className="rw-field-row">
              <label className="rw-field"><span>Origin</span><input maxLength="64" value={form.origin} onChange={(e) => update('origin', e.target.value)} placeholder="Pakistan"/></label>
              <label className="rw-field"><span>Available sizes</span><input value={form.sizes} onChange={(e) => update('sizes', e.target.value)} placeholder="S, M, L, XL"/></label>
            </div>
            <label className="rw-field"><span>Description</span><textarea rows="4" value={form.description} onChange={(e) => update('description', e.target.value)} placeholder="Describe the fabric, craftsmanship and details…"/></label>
          </div>
        </div>
        {formError && <div className="rw-form-error" role="alert">{formError}</div>}
        {!vendors.length && <div className="rw-form-hint">No vendors are registered yet. Register a vendor before adding catalogue products.</div>}
        <footer className="rw-product-form-footer"><span><Icon name="spark" size={15}/> A thoughtful catalogue begins with accurate details.</span><div><button type="button" className="rw-btn rw-btn-outline" onClick={onClose} disabled={saving || uploading}>Cancel</button><button type="submit" className="rw-btn rw-btn-primary" disabled={saving || uploading || !vendors.length}>{uploading ? 'Uploading image…' : saving ? 'Saving product…' : product ? 'Save changes' : 'Add product'}</button></div></footer>
      </form>
    </section>
  </div>;
}

const PRE_ORDER_FILTERS = [['all', 'All'], ['reserved', 'New'], ['in-production', 'In production'], ['ready', 'Ready'], ['converted', 'Shipped'], ['cancelled', 'Cancelled']];

function PreOrdersView({ items, all, filter, onFilter, savingId, onUpdate }) {
  const countFor = (key) => key === 'all' ? all.length : all.filter((item) => item.status === key).length;
  return <section className="rw-panel rw-table-panel">
    <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">MADE TO ORDER</span><h2>Pre-order requests</h2><p>{number(items.length)} matching requests · checks for new requests every 20 seconds</p></div></div>
    <div className="rw-filter-tabs">{PRE_ORDER_FILTERS.map(([key, label]) => <button key={key} className={filter === key ? 'active' : ''} onClick={() => onFilter(key)}>{label} <span>{countFor(key)}</span></button>)}</div>
    {items.length ? <div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Request</th><th>Customer</th><th>Qty / size</th><th>Requested</th><th>Expected delivery</th><th>Status</th><th>Update</th></tr></thead><tbody>{items.map((item) => <PreOrderRow key={item.id} item={item} saving={savingId === `pre-${item.id}`} onUpdate={onUpdate}/>)}</tbody></table></div> : <Empty title={all.length ? 'No requests in this view' : 'No pre-order requests yet'} copy="Requests for out-of-stock and made-to-order pieces appear here as soon as customers submit them."/>}
  </section>;
}

function PreOrderRow({ item, saving, onUpdate }) {
  const savedDate = item.expected_date ? String(item.expected_date).slice(0, 10) : '';
  const [status, setStatus] = useState(item.status || 'reserved');
  const [expectedDate, setExpectedDate] = useState(savedDate);
  useEffect(() => { setStatus(item.status || 'reserved'); setExpectedDate(savedDate); }, [item.status, savedDate]);
  const changed = status !== item.status || expectedDate !== savedDate;
  return <tr>
    <td><strong className="rw-order-number">PO-{item.id}</strong><small className="rw-cell-muted">{item.product_name || 'Product'}</small><small className="rw-cell-muted">{item.vendor_name}</small>{item.notes && <small className="rw-cell-note">“{item.notes}”</small>}</td>
    <td><span className="rw-cell-primary">{item.customer_name || 'Customer'}</span><small className="rw-cell-muted">{item.email || item.phone || ''}</small></td>
    <td>{number(item.qty)}{item.size ? <small className="rw-cell-muted">Size {item.size}</small> : null}<small className="rw-cell-muted">{item.total_usd == null ? 'Legacy price — review' : `Paid ${money(item.paid_usd)} / ${money(item.total_usd)} (${item.installment_mode || "unpaid"})`}</small></td>
    <td>{date(item.created_at)}</td>
    <td><input aria-label={`Expected date for pre-order ${item.id}`} type="date" className="rw-inline-select" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)}/></td>
    <td><Status value={item.status}/><select aria-label={`Status for pre-order ${item.id}`} className="rw-inline-select" value={status} onChange={(e) => setStatus(e.target.value)}>{['reserved','in-production','ready','converted','cancelled'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></td>
    <td><button className="rw-small-action" disabled={saving || !changed} onClick={() => onUpdate(item, status, expectedDate)}>{saving ? 'Saving…' : 'Save'}</button></td>
  </tr>;
}

function PaymentsView({ data, query }) {
  if (!data) return <section className="rw-panel"><Empty title="Payments are not available" copy="Restart the backend so the payment ledger table is created, then refresh."/></section>;
  const q = query.toLowerCase();
  const rows = (data.transactions || []).filter((t) => `${t.order_number} ${t.customer_name || ''} ${t.payer_id || ''} ${t.transaction_id} ${t.mode}`.toLowerCase().includes(q));
  const s = data.summary || {};
  return <>
    {data.test_mode_enabled && <div className="rw-alert rw-test-alert"><span><b>Test mode is on.</b> Customers can pay with a dummy PayPal ID (no real money). It switches off automatically in production or when PAYPAL_MODE=live.</span></div>}
    <section className="rw-pay-metrics">
      <article className="rw-metric-card"><div className="rw-metric-icon sand"><Icon name="wallet" size={19}/></div><span className="rw-metric-label">Test balance</span><strong>{money(s.test_balance_usd)}</strong><small>{number(s.test_count)} simulated payments</small></article>
      <article className="rw-metric-card"><div className="rw-metric-icon sage"><Icon name="wallet" size={19}/></div><span className="rw-metric-label">PayPal balance</span><strong>{money(s.paypal_balance_usd)}</strong><small>Sandbox + live captures</small></article>
      <article className="rw-metric-card"><div className="rw-metric-icon plum"><Icon name="bag" size={19}/></div><span className="rw-metric-label">Transactions</span><strong>{number(s.count)}</strong><small>All payment records</small></article>
    </section>
    <section className="rw-panel rw-table-panel">
      <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">MERCHANT ACCOUNT</span><h2>Payments received</h2><p>{number(rows.length)} transactions · checks for new payments every 20 seconds</p></div></div>
      {rows.length ? <div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Date</th><th>Order</th><th>Customer</th><th>Paid with (PayPal ID)</th><th>Transaction ID</th><th>Mode</th><th>Amount</th></tr></thead><tbody>{rows.map((t) => <tr key={t.id}>
        <td>{date(t.created_at)}<small className="rw-cell-muted">{new Date(t.created_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</small></td>
        <td><strong className="rw-order-number">{t.order_number}</strong><small className="rw-cell-muted">{titleCase(t.order_status)}</small></td>
        <td><span className="rw-cell-primary">{t.customer_name}</span><small className="rw-cell-muted">{t.customer_email || t.customer_phone || ''}</small></td>
        <td>{t.payer_id || '—'}</td>
        <td><code className="rw-code">{t.transaction_id}</code></td>
        <td>{t.mode === 'test' ? <TestChip/> : <Status value={t.mode}/>}</td>
        <td className="rw-money-cell">{money(t.amount_usd)}</td>
      </tr>)}</tbody></table></div> : <Empty title="No payments yet" copy="When a customer pays at checkout (PayPal or test mode), the payment appears here straight away."/>}
    </section>
  </>;
}

function AiInsightsPanel({ data }) {
  if (!data) return null;
  const sig = data.signals || {};
  const signals = [['Product views', sig.views, '×1'], ['Cart adds', sig.cart, '×1.5'], ['Wishlist saves', sig.wishlist, '×2'], ['Pre-orders', sig.pre_orders, '×3'], ['Purchases', sig.purchases, '×3']];
  return <section className="rw-ai-panel">
    <article className="rw-insight-hero rw-ai-hero"><span className="rw-panel-eyebrow">AI RECOMMENDATION ENGINE</span><h2>{number(data.shoppers_modelled)} <span>{Number(data.shoppers_modelled) === 1 ? 'shopper' : 'shoppers'} modelled · {number(data.products_with_signals)} products with signals</span></h2><p>{data.model}. Each customer sees picks with a reason such as “Because you viewed…”.</p><div className="rw-insight-hero-mark"><Icon name="spark" size={52}/></div></article>
    <article className="rw-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">LEARNING SIGNALS</span><h2>What the AI learns from</h2><p>Signal weight in brackets</p></div></div><div className="rw-signal-grid">{signals.map(([label, value, weight]) => <div key={label}><strong>{number(value)}</strong><span>{label} <em>{weight}</em></span></div>)}</div></article>
    <article className="rw-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">PRE-ORDER DEMAND</span><h2>Most requested pieces</h2><p>Plan production for these first</p></div></div>{(data.pre_order_demand || []).length ? <div className="rw-top-list">{data.pre_order_demand.map((item, index) => <div className="rw-top-product" key={item.id}><span className="rw-rank">0{index + 1}</span><div className="rw-top-product-info"><strong>{item.name}</strong><small>{number(item.requested)} pieces · {number(item.requests)} request(s)</small></div></div>)}</div> : <Empty title="No pre-order demand yet" copy="Requested made-to-order pieces will be ranked here."/>}</article>
    <article className="rw-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">COLLABORATIVE FILTERING</span><h2>Liked together</h2><p>Pairs chosen by two or more of the same shoppers</p></div></div>{(data.liked_together || []).length ? <div className="rw-top-list">{data.liked_together.map((pair, index) => <div className="rw-top-product" key={index}><span className="rw-rank">0{index + 1}</span><div className="rw-top-product-info"><strong>{pair.a} + {pair.b}</strong><small>similarity {pair.score}</small></div></div>)}</div> : <Empty title="Not enough shared activity yet" copy="As more customers browse and buy, related pairs will appear here."/>}</article>
  </section>;
}

function InsightsView({ insights }) {
  if (!insights) return <section className="rw-panel"><Empty title="Insights are not available yet" copy="Customer browsing signals will appear here when product-view data is collected."/></section>;
  const categories = insights.views_by_category || [];
  const maxCategory = Math.max(1, ...categories.map((item) => Number(item.views || 0)));
  return <div className="rw-insights-grid">
    <article className="rw-insight-hero"><span className="rw-panel-eyebrow">CUSTOMER INTEREST</span><h2>{number(insights.total_views)} <span>product views recorded</span></h2><p>Browsing activity gives your team a useful signal of what customers are exploring.</p><div className="rw-insight-hero-mark"><Icon name="chart" size={52}/></div></article>
    <article className="rw-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">COLLECTION INTEREST</span><h2>Views by category</h2></div></div>{categories.length ? <div className="rw-category-bars">{categories.map((item) => <div className="rw-category-row" key={item.category}><div><span>{titleCase(item.category)}</span><strong>{number(item.views)}</strong></div><i><b style={{ width: `${(Number(item.views || 0) / maxCategory) * 100}%` }}/></i></div>)}</div> : <Empty title="No category data yet" copy="Category views will be shown once shoppers browse the catalogue."/>}</article>
    <article className="rw-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">SEVEN DAY TREND</span><h2>Trending products</h2></div></div>{(insights.trending_7d || []).length ? <div className="rw-top-list">{insights.trending_7d.map((item, index) => <div className="rw-top-product" key={item.id}><span className="rw-rank">0{index + 1}</span><div className="rw-top-product-info"><strong>{item.name}</strong><small>{number(item.views)} views this week</small></div></div>)}</div> : <Empty title="No recent trend data" copy="Products with recent interest will appear here."/>}</article>
    <article className="rw-panel"><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">SAVED BY SHOPPERS</span><h2>Most wishlisted</h2></div></div>{(insights.most_wishlisted || []).length ? <div className="rw-top-list">{insights.most_wishlisted.map((item, index) => <div className="rw-top-product" key={item.id}><span className="rw-rank">0{index + 1}</span><div className="rw-top-product-info"><strong>{item.name}</strong><small>{number(item.saves)} wishlist saves</small></div></div>)}</div> : <Empty title="No wishlist data yet" copy="Popular saved products will appear here."/>}</article>
  </div>;
}


function UatSurveyView({ data }) {
  const responses = data?.responses || [];
  const total = Number(data?.total || 0);
  const averageFor = (key) => {
    const values = responses.map((item) => Number(item.ratings?.[key])).filter((value) => Number.isFinite(value) && value >= 1 && value <= 5);
    return values.length ? { mean: values.reduce((sum, value) => sum + value, 0) / values.length, n: values.length } : { mean: null, n: 0 };
  };
  const taskCounts = ['B1','B2','B3','B4','B5','B6','B7','B8','B9','B10'].map((key) => {
    const counts = { independent: 0, help: 0, unable: 0, not_attempted: 0 };
    responses.forEach((item) => {
      const value = item.task_results?.[key];
      if (Object.prototype.hasOwnProperty.call(counts, value)) counts[value] += 1;
    });
    return { key, ...counts };
  });

  function csvCell(value) {
    const text = value == null ? '' : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  }

  function exportCsv() {
    if (!responses.length) return;
    const headers = [
      'response_id','submitted_at','device','shopping_frequency','first_visit','overall_rating',
      ...Array.from({ length: 10 }, (_, i) => `B${i + 1}`),
      ...Array.from({ length: 14 }, (_, i) => `C${i + 1}`),
      'useful_features','problem_description','improvement','other_comments'
    ];
    const rows = responses.map((item) => [
      item.id,
      item.created_at,
      item.device,
      item.shopping_frequency,
      item.first_visit ? 'yes' : 'no',
      item.overall_rating,
      ...Array.from({ length: 10 }, (_, i) => item.task_results?.[`B${i + 1}`] || ''),
      ...Array.from({ length: 14 }, (_, i) => item.ratings?.[`C${i + 1}`] ?? ''),
      (item.useful_features || []).join('; '),
      item.problem_description || '',
      item.improvement || '',
      item.other_comments || '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'riwaayat-uat-responses.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return <div className="rw-uat-admin">
    <section className="rw-uat-admin-summary">
      <article><span className="rw-panel-eyebrow">COMPLETED RESPONSES</span><strong>{number(total)}</strong><small>Target: 30–50 genuine respondents</small></article>
      <article><span className="rw-panel-eyebrow">MINIMUM TARGET</span><strong>{total >= 30 ? 'Reached' : `${Math.max(0, 30 - total)} needed`}</strong><small>{total >= 30 ? 'The 30-response minimum has been reached.' : 'Collect more eligible responses before reporting UAT findings.'}</small></article>
      <article><span className="rw-panel-eyebrow">DATA EXPORT</span><strong>{responses.length}</strong><small>Most recent records available for export (up to 500)</small><button className="rw-btn rw-btn-outline" onClick={exportCsv} disabled={!responses.length}>Download CSV</button></article>
    </section>

    <section className="rw-panel">
      <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">LIKERT SCALE</span><h2>Average statement ratings</h2><p>Scale: 1 = Strongly disagree, 5 = Strongly agree. N/A responses are excluded.</p></div></div>
      <div className="rw-uat-admin-ratings">
        {Array.from({ length: 14 }, (_, i) => {
          const key = `C${i + 1}`;
          const stat = averageFor(key);
          return <div className="rw-uat-admin-rating" key={key}><span>{key}</span><strong>{stat.mean == null ? '—' : stat.mean.toFixed(2)}</strong><small>n={stat.n}</small></div>;
        })}
      </div>
    </section>

    <section className="rw-panel">
      <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">TASK COMPLETION</span><h2>UAT task outcomes</h2><p>Independent completion, completion with help, unable to complete and not attempted.</p></div></div>
      {responses.length ? <div className="rw-uat-admin-table-wrap"><table className="rw-uat-admin-table"><thead><tr><th>Task</th><th>Independent</th><th>With help</th><th>Unable</th><th>Not attempted</th></tr></thead><tbody>{taskCounts.map((item) => <tr key={item.key}><td>{item.key}</td><td>{item.independent}</td><td>{item.help}</td><td>{item.unable}</td><td>{item.not_attempted}</td></tr>)}</tbody></table></div> : <Empty title="No UAT responses yet" copy="Share the public /uat-survey link with participants. Responses will appear here after submission."/>}
    </section>

    <section className="rw-panel">
      <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">RECENT SUBMISSIONS</span><h2>Respondent records</h2><p>Anonymous records only; no names or contact details are collected.</p></div></div>
      {responses.length ? <div className="rw-uat-admin-table-wrap"><table className="rw-uat-admin-table"><thead><tr><th>Reference</th><th>Date</th><th>Device</th><th>Online shopping</th><th>Overall rating</th></tr></thead><tbody>{responses.slice(0, 20).map((item) => <tr key={item.id}><td>UAT-{item.id}</td><td>{date(item.created_at)}</td><td>{titleCase(item.device)}</td><td>{titleCase(item.shopping_frequency)}</td><td>{titleCase(item.overall_rating)}</td></tr>)}</tbody></table></div> : <Empty title="Waiting for respondents" copy="No responses have been submitted yet. Do not add estimated or invented results."/>}
    </section>
  </div>;
}

function InstallmentLedger(){const [items,setItems]=useState([]),[error,setError]=useState('');const load=()=>api.get('/admin/installments').then(r=>{setItems(r.data.items);setError('')}).catch(e=>setError(e.response?.data?.error||'Installment ledger unavailable.'));useEffect(()=>{load();const timer=setInterval(load,20000);return()=>clearInterval(timer)},[]);return <section className="rw-panel" style={{marginTop:20}}><div className="rw-panel-head"><div><span className="rw-panel-eyebrow">MADE TO ORDER</span><h2>Pre-order installment ledger</h2><p>Latest 500 sessions · captured and pending · test/sandbox/live separated</p></div><button className="rw-btn rw-btn-outline" onClick={load}>Refresh</button></div>{error?<p>{error}</p>:!items.length?<p>No installment sessions yet.</p>:<div className="rw-table-wrap"><table className="rw-table"><thead><tr><th>Request</th><th>Customer</th><th>Phase</th><th>Amount</th><th>Mode</th><th>State</th><th>Capture reference</th></tr></thead><tbody>{items.map(i=><tr key={i.id}><td>PO-{i.pre_order_id}<small className="rw-cell-muted">{i.product_name}</small></td><td>{i.customer_name}</td><td>{i.phase}</td><td>{money(i.amount_usd)}</td><td>{i.mode}</td><td>{i.paid_at?`Paid · ${date(i.paid_at)}`:'Awaiting capture'}</td><td>{i.capture_id||'—'}</td></tr>)}</tbody></table></div>}</section>}
