import PeriodSummary from '../components/PeriodSummary';
import NotificationBell from '../components/NotificationBell';
import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import '../styles/admin.css';
import '../styles/vendor.css';

const emptyForm = {
  name: '', category: 'pakistani', subcategory: '', price_usd: '', stock_qty: 1,
  stock_status: 'in-stock', fabric: '', origin: '', description: '', sizes: '', primary_image: '',
};
const money = value => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 2,
}).format(Number(value || 0));
const titleCase = value => String(value || 'unknown').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const dateInput = value => {
  if (!value) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  }
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : '';
};

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    tag: <><path d="M20.5 13 13 20.5a2.1 2.1 0 0 1-3 0L3.5 14V3.5H14l6.5 6.5a2.1 2.1 0 0 1 0 3Z"/><circle cx="8" cy="8" r="1.2"/></>,
    box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v9"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    store: <><path d="M3 10.5V21h18V10.5M2 10.5 4.5 4h15l2.5 6.5"/><path d="M2 10.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></>,
    wallet: <><rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16.5 15h1.5M6 6V5a2 2 0 0 1 2-2h9"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 5-6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.grid}</svg>;
}

function Status({ value }) {
  const normalized = String(value || 'unknown').toLowerCase().replace(/\s+/g, '-');
  return <span className={`rw-status is-${normalized}`}>{titleCase(value)}</span>;
}

function Empty({ icon = 'box', title, copy }) {
  return <div className="rw-empty"><span className="rw-empty-icon"><Icon name={icon} size={23}/></span><strong>{title}</strong><p>{copy}</p></div>;
}

function VendorPreOrderRow({ item, onSave, saving }) {
  const saved = dateInput(item.expected_date);
  const [status, setStatus] = useState(item.status);
  const [date, setDate] = useState(saved);
  useEffect(() => { setStatus(item.status); setDate(saved); }, [item.status, saved]);
  const changed = status !== item.status || date !== saved;
  return (
    <tr>
      <td><strong className="rw-vendor-ref">PO-{item.id}</strong><span className="rw-cell-muted">{item.product_name}</span><span className="rw-cell-muted">{item.total_usd == null ? "Legacy price — review" : `Paid ${money(item.paid_usd)} / ${money(item.total_usd)} (${item.installment_mode || "unpaid"})`}</span>{item.notes && <span className="rw-cell-muted">“{item.notes}”</span>}</td>
      <td><span className="rw-cell-primary">{item.customer_name || 'Customer'}</span><span className="rw-cell-muted">{dateLabel(item.created_at)}</span></td>
      <td>{item.qty}{item.size ? ` · ${item.size}` : ''}</td>
      <td><input className="rw-inline-input" aria-label={`Expected delivery date for pre-order ${item.id}`} type="date" value={date} onChange={e => setDate(e.target.value)}/></td>
      <td><select className="rw-inline-select" aria-label={`Status for pre-order ${item.id}`} value={status} onChange={e => setStatus(e.target.value)}>{['reserved', 'in-production', 'ready', 'converted', 'cancelled'].map(s => <option key={s} value={s}>{titleCase(s)}</option>)}</select></td>
      <td><button className="rw-small-action" disabled={!changed || saving} onClick={() => onSave(item, status, date)}>{saving ? 'Saving…' : 'Save'}</button></td>
    </tr>
  );
}

export default function VendorDashboard() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [preOrders, setPreOrders] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingOrderId, setSavingOrderId] = useState(null);
  const [savingPreOrderId, setSavingPreOrderId] = useState(null);
  const [productQuery, setProductQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [activeSection, setActiveSection] = useState('overview');

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError('');
    const [s, p, o, po] = await Promise.allSettled([
      api.get('/vendor/stats'), api.get('/vendor/products'), api.get('/vendor/orders'), api.get('/pre-orders'),
    ]);
    const criticalFailures = [s, p, o].filter(result => result.status === 'rejected');
    if (s.status === 'fulfilled') setStats(s.value.data);
    if (p.status === 'fulfilled') setProducts(p.value.data.items || []);
    if (o.status === 'fulfilled') setOrders(o.value.data.orders || []);
    if (po.status === 'fulfilled') setPreOrders(po.value.data.pre_orders || []);
    else setPreOrders([]);
    if (criticalFailures.length) {
      const firstError = criticalFailures[0].reason;
      setError(firstError?.response?.data?.error || firstError?.response?.data?.message || 'Could not load the vendor workspace. Please check your connection and try again.');
    } else if (po.status === 'rejected') {
      setNotice('Your main workspace loaded, but pre-order requests could not be retrieved.');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const inventory = useMemo(() => ({
    inStock: products.filter(p => p.stock_status === 'in-stock' && Number(p.stock_qty) > 0).length,
    lowStock: products.filter(p => p.stock_status === 'in-stock' && Number(p.stock_qty) > 0 && Number(p.stock_qty) <= 3).length,
    preOrder: products.filter(p => p.stock_status === 'pre-order').length,
  }), [products]);

  const filteredProducts = useMemo(() => products.filter(product => {
    const query = productQuery.trim().toLowerCase();
    const matchesQuery = !query || `${product.name || ''} ${product.subcategory || ''} ${product.fabric || ''}`.toLowerCase().includes(query);
    const matchesCategory = categoryFilter === 'all' || product.category === categoryFilter;
    return matchesQuery && matchesCategory;
  }), [products, productQuery, categoryFilter]);

  function startEdit(product) {
    let sizes = product.sizes || [];
    if (typeof sizes === 'string') { try { sizes = JSON.parse(sizes); } catch { sizes = []; } }
    setEditing(product.id);
    setForm({
      name: product.name || '', category: product.category || 'pakistani', subcategory: product.subcategory || '',
      price_usd: product.price_usd ?? '', stock_qty: product.stock_qty ?? 0,
      stock_status: product.stock_status || 'in-stock', fabric: product.fabric || '', origin: product.origin || '',
      description: product.description || '', primary_image: product.primary_image || '', sizes: Array.isArray(sizes) ? sizes.join(', ') : '',
    });
    document.getElementById('vendor-product-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function uploadImage(file) { if (!file) return; setSaving(true);setError('');try {if(file.size>5*1024*1024)throw new Error('Image must be under 5 MB.');const image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});const {data}=await api.post('/products/upload-image',{image});setForm(f=>({...f,primary_image:data.url}));}catch(e){setError(e.response?.data?.error||e.message||'Upload failed.')}finally{setSaving(false)}}
  function resetForm() { setEditing(null); setForm(emptyForm); }

  async function saveProduct(event) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    const payload = {
      ...form, price_usd: Number(form.price_usd), stock_qty: Number(form.stock_qty),
      sizes: form.sizes.split(',').map(s => s.trim()).filter(Boolean),
    };
    try {
      if (editing) await api.put(`/products/${editing}`, payload);
      else await api.post('/products', payload);
      const wasEditing = Boolean(editing);
      resetForm(); setNotice(wasEditing ? 'Changes submitted for admin approval.' : 'New product submitted. It will appear after approval.');
      await load(true);
    } catch (e) { setError(e.response?.data?.error || e.response?.data?.message || 'Could not save this product.'); }
    finally { setSaving(false); }
  }

  async function archiveProduct(product) {
    if (!window.confirm(`Archive “${product.name}” from the customer catalogue?`)) return;
    setError(''); setNotice('');
    try { await api.delete(`/products/${product.id}`); setNotice('Product archived from the catalogue.'); await load(true); }
    catch (e) { setError(e.response?.data?.error || 'Could not archive this product.'); }
  }

  async function updatePreOrder(item, status, expected_date) {
    setError(''); setNotice(''); setSavingPreOrderId(item.id);
    try {
      await api.patch(`/pre-orders/${item.id}`, { status, expected_date: expected_date || null });
      setNotice(`Pre-order PO-${item.id} updated. The customer has been notified.`); await load(true);
    } catch (e) { setError(e.response?.data?.error || 'Could not update this pre-order.'); }
    finally { setSavingPreOrderId(null); }
  }

  async function updateOrder(order, status, tracking_number, tracking_carrier) {
    setError(''); setNotice(''); setSavingOrderId(order.id);
    try {
      await api.put(`/orders/${order.id}/status`, { status, tracking_number, tracking_carrier, note: `Vendor updated order status to ${status}.` });
      setNotice(`Order ${order.order_number} updated.`); await load(true);
    } catch (e) { setError(e.response?.data?.error || e.response?.data?.message || 'This order cannot be updated by this vendor.'); }
    finally { setSavingOrderId(null); }
  }

  const initials = (user?.full_name || 'Vendor').split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
  const firstName = (user?.full_name || 'Vendor').trim().split(/\s+/)[0];

  return (
    <div className="rw-admin rw-vendor">
      <aside className="rw-sidebar">
        <div className="rw-brand-lockup">
          <div className="rw-brand-mark">R</div>
          <div><strong>Riwaayat</strong><span>VENDOR STUDIO</span></div>
        </div>
        <div className="rw-side-caption">PARTNER SPACE</div>
        <nav className="rw-side-nav" aria-label="Vendor dashboard navigation">
          <div className="rw-nav-group">
            <div className="rw-nav-label">Workspace</div>
            <a className={`rw-nav-item ${activeSection === 'overview' ? 'active' : ''}`} href="#overview" aria-label="Overview" onClick={() => setActiveSection('overview')}><Icon name="grid"/><span>Overview</span></a>
            <a className={`rw-nav-item ${activeSection === 'products' ? 'active' : ''}`} href="#products" aria-label="My products" onClick={() => setActiveSection('products')}><Icon name="tag"/><span>My products</span><small>{products.length}</small></a>
            <a className={`rw-nav-item ${activeSection === 'preorders' ? 'active' : ''}`} href="#preorders" aria-label="Pre-orders" onClick={() => setActiveSection('preorders')}><Icon name="clock"/><span>Pre-orders</span><small>{preOrders.length}</small></a>
            <a className={`rw-nav-item ${activeSection === 'orders' ? 'active' : ''}`} href="#orders" aria-label="Orders" onClick={() => setActiveSection('orders')}><Icon name="box"/><span>Orders</span><small>{orders.length}</small></a>
          </div>
        </nav>
        <div className="rw-sidebar-bottom">
          <div className="rw-sidebar-note"><span className="rw-note-spark"><Icon name="spark" size={15}/></span><strong>Your craft, beautifully presented.</strong><p>Keep your catalogue fresh and your customers informed.</p></div>
          <a className="rw-store-link" href="/support">Messages & support</a><a className="rw-store-link" href="/messages">Product conversations</a><a className="rw-store-link" href="/"><Icon name="store"/> View storefront</a>
          <button className="rw-logout" onClick={logout}><Icon name="logout"/> Log out</button>
        </div>
      </aside>

      <div className="rw-admin-main">
        <header className="rw-topbar">
          <div className="rw-topbar-left"><span className="rw-topbar-label">RIWAAYAT</span><span className="rw-topbar-divider">/</span><strong>Vendor workspace</strong></div>
          <div className="rw-topbar-right"><span className="rw-live-dot">Partner portal</span><NotificationBell/><button className="rw-top-icon rw-vendor-logout-top" onClick={logout} aria-label="Log out"><Icon name="logout" size={15}/><span>Log out</span></button><div className="rw-user-chip"><span className="rw-avatar">{initials}</span><span><strong>{user?.full_name || 'Vendor'}</strong><small>Verified workspace access</small></span></div></div>
        </header>

        <main className="rw-content">
          <section className="rw-page-heading" id="overview">
            <div><span className="rw-admin-kicker">YOUR BUSINESS AT A GLANCE</span><h1>Welcome back, {firstName}.</h1><p>A calm space to manage your collection, fulfil orders and grow your store.</p></div>
            <div className="rw-heading-actions"><span className="rw-date-pill">{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span><button className="rw-btn rw-btn-outline" onClick={() => load(true)} disabled={refreshing}><Icon name="refresh" size={15}/>{refreshing ? 'Refreshing…' : 'Refresh data'}</button></div>
          </section>
          <PeriodSummary/>

          {error && <div className="rw-alert rw-alert-error" role="alert">{error}<button onClick={() => load(true)} aria-label="Retry loading">Retry</button></div>}
          {notice && <div className="rw-alert rw-alert-note" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}

          {loading ? (
            <div className="rw-vendor-loading"><span className="rw-loader"/><span>Preparing your partner workspace…</span></div>
          ) : (
            <>
              <section className="rw-metric-grid rw-vendor-metrics" aria-label="Business summary">
                <article className="rw-metric-card"><span className="rw-metric-icon rose"><Icon name="tag"/></span><span className="rw-metric-label">Active catalogue</span><strong>{stats?.products_count ?? products.filter(p=>p.is_active).length}</strong><small>Products linked to your shop</small></article>
                <article className="rw-metric-card"><span className="rw-metric-icon sage"><Icon name="box"/></span><span className="rw-metric-label">Available stock</span><strong>{stats?.total_stock ?? '—'}</strong><small>{inventory.lowStock} item groups running low</small></article>
                <article className="rw-metric-card"><span className="rw-metric-icon plum"><Icon name="wallet"/></span><span className="rw-metric-label">Orders received</span><strong>{stats?.orders_count ?? orders.length}</strong><small>Orders containing your products</small></article>
                <article className="rw-revenue-card"><span className="rw-revenue-label">Paid sales value</span><strong>{money(stats?.total_revenue_usd)}</strong><span className="rw-revenue-foot"><span>Confirmed paid orders</span><span className="rw-revenue-decoration">✳</span></span></article>
              </section>

              <section className="rw-vendor-overview-grid">
                <article className="rw-panel">
                  <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">CATALOGUE HEALTH</span><h2>Inventory snapshot</h2><p>A quick look at how your products are stocked.</p></div><span className="rw-vendor-panel-icon"><Icon name="chart"/></span></div>
                  <div className="rw-vendor-inventory-stats">
                    <div><span className="rw-vendor-dot in-stock"/><span>In stock</span><strong>{inventory.inStock}</strong></div>
                    <div><span className="rw-vendor-dot low-stock"/><span>Low stock (1–3)</span><strong>{inventory.lowStock}</strong></div>
                    <div><span className="rw-vendor-dot pre-order"/><span>Pre-order</span><strong>{inventory.preOrder}</strong></div>
                  </div>
                  <p className="rw-vendor-helper">Keep quantities and availability accurate so customers know what they can order.</p>
                </article>
                <article className="rw-vendor-feature-card">
                  <div className="rw-vendor-feature-orbit">✳</div><span className="rw-panel-eyebrow">THE RIWAAYAT PROMISE</span><h2>Every piece has a story.</h2><p>Share thoughtful product details, clear sizing and accurate availability to help every customer shop with confidence.</p><a href="#products">Manage your collection <Icon name="plus" size={14}/></a>
                </article>
              </section>

              <section className="rw-panel rw-vendor-section" id="vendor-product-form">
                <div className="rw-panel-head rw-vendor-form-head"><div><span className="rw-panel-eyebrow">CATALOGUE MANAGEMENT</span><h2>{editing ? 'Refine your product' : 'Add a new product'}</h2><p>{editing ? 'Update the details customers see in your storefront.' : 'Submit a product with its photo. It becomes public after administrator approval.'}</p></div>{editing && <button className="rw-btn rw-btn-outline" type="button" onClick={resetForm}>Cancel editing</button>}</div>
                <form onSubmit={saveProduct} className="rw-vendor-form">
                  <label className="rw-field"><span>Product name *</span><input required maxLength="180" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Handwoven Jamdani Saree"/></label>
                  <label className="rw-field"><span>Collection *</span><select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}><option value="pakistani">Pakistani</option><option value="jamdani">Jamdani</option></select></label>
                  <label className="rw-field"><span>Subcategory</span><input maxLength="80" value={form.subcategory} onChange={e => setForm(f => ({ ...f, subcategory: e.target.value }))} placeholder="e.g. Formal wear"/></label>
                  <label className="rw-field"><span>Price (USD) *</span><input type="number" min="0" step="0.01" required value={form.price_usd} onChange={e => setForm(f => ({ ...f, price_usd: e.target.value }))} placeholder="0.00"/></label>
                  <label className="rw-field"><span>Stock quantity *</span><input type="number" min="0" max="100000" required value={form.stock_qty} onChange={e => setForm(f => ({ ...f, stock_qty: e.target.value, stock_status: Number(e.target.value) > 0 ? 'in-stock' : 'pre-order' }))}/></label>
                  <label className="rw-field"><span>Availability *</span><select value={form.stock_status} onChange={e => setForm(f => ({ ...f, stock_status: e.target.value }))}><option value="in-stock">In stock</option><option value="pre-order">Pre-order</option><option value="sold-out">Sold out</option></select></label>
                  <label className="rw-field"><span>Fabric</span><input maxLength="100" value={form.fabric} onChange={e => setForm(f => ({ ...f, fabric: e.target.value }))} placeholder="e.g. Pure cotton"/></label>
                  <label className="rw-field"><span>Origin</span><input maxLength="100" value={form.origin} onChange={e => setForm(f => ({ ...f, origin: e.target.value }))} placeholder="e.g. Bangladesh"/></label>
                  <label className="rw-field"><span>Sizes (comma-separated)</span><input maxLength="180" value={form.sizes} onChange={e => setForm(f => ({ ...f, sizes: e.target.value }))} placeholder="S, M, L, XL"/></label>
                  <label className="rw-field rw-vendor-description"><span>Description</span><textarea rows="3" maxLength="2500" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Describe the material, craftsmanship and details of this piece…"/></label>
                  <label className="rw-field"><span>Primary product image URL</span><input type="text" maxLength="500" value={form.primary_image} onChange={e=>setForm(f=>({...f,primary_image:e.target.value}))} placeholder="https://…"/></label><label className="rw-field"><span>Upload JPG / PNG / WebP (5 MB max)</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>uploadImage(e.target.files?.[0])}/></label>{form.primary_image&&<img src={form.primary_image} alt="Product preview" style={{width:120,height:140,objectFit:'cover',borderRadius:10}}/>}<div className="rw-vendor-form-actions"><span className="rw-vendor-required-note">* Required fields</span><button className="rw-btn rw-btn-primary" disabled={saving}>{saving ? 'Saving product…' : <><Icon name={editing ? 'refresh' : 'plus'} size={15}/>{editing ? 'Submit changes for approval' : 'Submit for approval'}</>}</button></div>
                </form>
              </section>

              <section className="rw-panel rw-vendor-section" id="products">
                <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">YOUR COLLECTION</span><h2>My products <span className="rw-vendor-count">{products.length}</span></h2><p>Review stock, prices and product availability.</p></div></div>
                <div className="rw-list-toolbar"><label className="rw-search"><Icon name="search" size={16}/><input aria-label="Search products" placeholder="Search your products…" value={productQuery} onChange={e => setProductQuery(e.target.value)}/></label><select className="rw-select" aria-label="Filter products by collection" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="all">All collections</option><option value="pakistani">Pakistani</option><option value="jamdani">Jamdani</option></select></div>
                {filteredProducts.length ? <div className="rw-table-wrap"><table className="rw-table rw-vendor-table"><thead><tr><th>Product</th><th>Collection</th><th>Price</th><th>Stock</th><th>Availability</th><th>Approval</th><th>Actions</th></tr></thead><tbody>{filteredProducts.map(product => <tr key={product.id}><td><div className="rw-product-cell">{product.primary_image&&<img src={product.primary_image} alt={product.name}/>}<span><span className="rw-cell-primary">{product.name}</span><span className="rw-cell-muted">{product.subcategory || product.fabric || 'Riwaayat collection'}</span></span></div></td><td>{titleCase(product.category)}</td><td className="rw-money-cell">{money(product.price_usd)}</td><td>{product.stock_qty ?? 0}</td><td><Status value={product.stock_status}/></td><td><Status value={product.approval_status}/>{product.rejection_reason&&<small className="rw-cell-muted">{product.rejection_reason}</small>}</td><td><div className="rw-vendor-row-actions"><button className="rw-small-action" onClick={() => startEdit(product)}>Edit</button><button className="rw-small-action danger" onClick={() => archiveProduct(product)}>Archive</button></div></td></tr>)}</tbody></table></div> : <Empty title={productQuery || categoryFilter !== 'all' ? 'No matching products' : 'Your collection is ready for its first piece'} copy={productQuery || categoryFilter !== 'all' ? 'Try a different search or collection filter.' : 'Add your first product using the form above to start building your catalogue.'}/>}</section>

              <section className="rw-panel rw-vendor-section" id="preorders">
                <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">MADE-TO-ORDER</span><h2>Pre-order requests <span className="rw-vendor-count">{preOrders.length}</span></h2><p>Set an expected delivery date and keep customers updated on progress.</p></div></div>
                {preOrders.length ? <div className="rw-table-wrap"><table className="rw-table rw-vendor-table rw-vendor-wide-table"><thead><tr><th>Request / product</th><th>Customer</th><th>Qty / size</th><th>Expected delivery</th><th>Status</th><th>Action</th></tr></thead><tbody>{preOrders.map(item => <VendorPreOrderRow key={item.id} item={item} onSave={updatePreOrder} saving={savingPreOrderId === item.id}/>)}</tbody></table></div> : <Empty icon="clock" title="No pre-order requests yet" copy="Customer requests for your made-to-order products will appear here."/>}
              </section>

              <section className="rw-panel rw-vendor-section" id="orders">
                <div className="rw-panel-head"><div><span className="rw-panel-eyebrow">FULFILMENT</span><h2>Your orders <span className="rw-vendor-count">{orders.length}</span></h2><p>Track order progress for products in your collection.</p></div></div>
                {orders.length ? <div className="rw-table-wrap"><table className="rw-table rw-vendor-table"><thead><tr><th>Order</th><th>Placed</th><th>Destination</th><th>Payment</th><th>Your total</th><th>Order status & tracking</th></tr></thead><tbody>{orders.map(order=><VendorOrderRow key={order.id} order={order} saving={savingOrderId===order.id} onSave={updateOrder}/> )}</tbody></table></div> : <Empty title="No orders to fulfil yet" copy="When a customer places an order containing one of your products, it will appear here."/>}
              </section>

              <footer className="rw-admin-footer"><span>RIWAAYAT · VENDOR STUDIO</span><span>Made with care for independent makers.</span></footer>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function VendorOrderRow({order,saving,onSave}){const [status,setStatus]=useState(order.status),[number,setNumber]=useState(order.tracking_number||''),[carrier,setCarrier]=useState(order.tracking_carrier||'');useEffect(()=>{setStatus(order.status);setNumber(order.tracking_number||'');setCarrier(order.tracking_carrier||'')},[order.status,order.tracking_number,order.tracking_carrier]);return <tr><td><strong className="rw-order-number">{order.order_number}</strong></td><td>{dateLabel(order.created_at)}</td><td>{order.shipping_country||'—'}</td><td><Status value={order.payment_status}/></td><td>{money(order.vendor_subtotal_usd)}</td><td><div className="rw-order-inputs"><select className="rw-inline-select" value={status} onChange={e=>setStatus(e.target.value)}>{[...new Set(['pending','processing','ready','shipped','delivered',order.status])].map(s=><option key={s} value={s}>{titleCase(s)}</option>)}</select><input className="rw-inline-input" value={carrier} placeholder="Carrier" onChange={e=>setCarrier(e.target.value)}/><input className="rw-inline-input" value={number} placeholder="Tracking ID" onChange={e=>setNumber(e.target.value)}/><button className="rw-small-action" disabled={saving||status===order.status&&number===(order.tracking_number||'')&&carrier===(order.tracking_carrier||'')} onClick={()=>onSave(order,status,number,carrier)}>{saving?'Saving…':'Save'}</button></div></td></tr>}
