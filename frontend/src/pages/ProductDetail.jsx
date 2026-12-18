import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { productsApi } from '../api/products';
import { wishlistApi } from '../api/wishlist';
import { recommendApi, messagesApi, preOrdersApi } from '../api/extra';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import ProductCard from '../components/ProductCard';
import { pushRecent } from '../utils/recent';

function parseSizes(value) {
  if (Array.isArray(value)) return value;
  try { return JSON.parse(value || '[]'); } catch { return []; }
}

export default function ProductDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const { user } = useAuth();
  const { format } = useCurrency();
  const [product, setProduct] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [alsoViewed, setAlsoViewed] = useState([]);
  const [size, setSize] = useState('');
  const [preOrderQty, setPreOrderQty] = useState(1);
  const [preOrderNotes, setPreOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const preOrderRef = useRef(null);

  useEffect(() => {
    setMsg(''); setErr(''); setPlaced(null); setPreOrderQty(1); setPreOrderNotes('');
    setProduct(null);
    productsApi.get(id).then(({ product }) => {
      setProduct(product);
      const sizes = parseSizes(product.sizes);
      setSize(sizes.length ? sizes[0] : '');
    }).catch(() => setErr('This product could not be loaded.'));
    pushRecent(id);                                   // browser history for guest recommendations
    recommendApi.trackView(id);                       // behaviour signal for the recommender
    recommendApi.similar(id, 4).then(d => setSimilar(d.items || [])).catch(() => setSimilar([]));
    recommendApi.alsoViewed(id, 4).then(d => setAlsoViewed(d.items || [])).catch(() => setAlsoViewed([]));
    window.scrollTo(0, 0);
  }, [id]);

  // Arriving from a "Pre-order now" button: bring the pre-order panel into view.
  useEffect(() => {
    if (product && params.get('preorder') && preOrderRef.current) {
      preOrderRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [product, params]);

  async function handleAdd() {
    setErr(''); setMsg('');
    if (!user) { navigate('/login', { state: { from: `/product/${id}` } }); return; }
    try {
      await add(product.id, 1, size || null);
      setMsg('Added to cart!');
    } catch (e) {
      setErr(e.response?.data?.error || e.message);
    }
  }

  async function handlePreOrder(event) {
    event?.preventDefault();
    setErr(''); setMsg('');
    if (!user) { navigate('/login', { state: { from: `/product/${id}?preorder=1` } }); return; }
    setSubmitting(true);
    try {
      const { pre_order } = await preOrdersApi.create({ product_id: product.id, qty: preOrderQty, size: size || null, notes: preOrderNotes });
      setPlaced(pre_order);
    } catch (e) {
      setErr(e.response?.data?.error || 'Could not submit the pre-order request. Please check your connection and try again.');
    } finally { setSubmitting(false); }
  }

  async function handleWishlist() {
    if (!user) { navigate('/login'); return; }
    try { await wishlistApi.add(product.id); setMsg('Added to wishlist!'); }
    catch (e) { setErr(e.response?.data?.error || 'Could not update your wishlist.'); }
  }

  async function contactVendor() {
    if (!user) { navigate('/login', { state: { from: `/product/${id}` } }); return; }
    try {
      const { conversation } = await messagesApi.start({
        product_id: product.id,
        body: `Hi, I'm interested in "${product.name}". Could you share more details?`,
      });
      navigate(`/messages/${conversation.id}`);
    } catch (e) {
      setErr(e.response?.data?.error || 'Could not start chat');
    }
  }

  if (!product) return <div className="container section">{err ? <div className="alert alert-error">{err}</div> : <p>Loading…</p>}</div>;

  const sizes = parseSizes(product.sizes);
  const isPreOrder = product.stock_status === 'pre-order' || (product.stock_status === 'in-stock' && Number(product.stock_qty) <= 0);
  const staffAccount = user && user.role !== 'customer';
  const statusText = product.stock_status === 'pre-order' ? 'Made to order (pre-order)'
    : product.stock_status === 'sold-out' ? 'Sold out'
    : Number(product.stock_qty) > 0 ? `In stock (${product.stock_qty} available)` : 'Out of stock — available to pre-order';

  return (
    <div className="container">
      <div className="product-detail">
        <img src={product.primary_image} alt={product.name} />
        <div>
          <p className="eyebrow">{product.vendor_name} · {product.origin}</p>
          <h1>{product.name}</h1>
          <p className="price" style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>{format(product.price_usd)}</p>
          <p className="muted" style={{ marginBottom: 24 }}>{product.description}</p>
          <p><strong>Fabric:</strong> {product.fabric}</p>
          <p><strong>Availability:</strong> {statusText}</p>

          {sizes.length > 0 && !placed && (
            <div style={{ margin: '24px 0' }}>
              <p className="label">Size</p>
              <div className="flex" style={{ flexWrap: 'wrap' }}>
                {sizes.map(s => (
                  <button key={s} type="button" className={`btn ${size === s ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setSize(s)} style={{ padding: '8px 16px' }}>{s}</button>
                ))}
              </div>
            </div>
          )}

          {err && <div className="alert alert-error">{err}</div>}
          {msg && <div className="alert alert-success">{msg}</div>}

          {isPreOrder ? (
            <div className="preorder-box" ref={preOrderRef} id="preorder">
              {placed ? (
                <div className="preorder-done">
                  <strong>Pre-order PO-{placed.id} received ✓</strong>
                  <p>{placed.qty} × {placed.product_name}{placed.size ? ` · size ${placed.size}` : ''}. The team has been notified.
                    You will get a notification when the expected delivery date is confirmed.</p>
                  <div className="flex" style={{ flexWrap: 'wrap' }}>
                    <Link className="btn btn-primary" to="/account?tab=preorders">Pay deposit / track pre-order</Link>
                    <button type="button" className="btn btn-outline" onClick={() => setPlaced(null)}>Pre-order another</button>
                  </div>
                </div>
              ) : staffAccount ? (
                <p className="muted" style={{ margin: 0 }}>
                  You are signed in as <strong>{user.role}</strong>. Pre-orders are placed from a customer account;
                  {user.role === 'admin' ? ' new requests appear in Admin Studio → Pre-orders.' : ' requests for your products appear in your vendor dashboard.'}
                </p>
              ) : (
                <form onSubmit={handlePreOrder} className="preorder-form">
                  <p className="preorder-title">Reserve this piece</p>
                  <p className="muted" style={{ margin: '0 0 14px', fontSize: 13 }}>
                    This item is made to order. Submit a request, pay a 50% deposit in My Account, then pay the remaining balance when your item is ready.
                  </p>
                  <div className="preorder-fields">
                    <label className="label" htmlFor="preorder-qty">Quantity
                      <input id="preorder-qty" className="input" type="number" min="1" max="20" value={preOrderQty}
                        onChange={e => setPreOrderQty(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} />
                    </label>
                    <label className="label" htmlFor="preorder-notes">Notes for the artisan (optional)
                      <input id="preorder-notes" className="input" maxLength={300} placeholder="e.g. needed before 15 March" value={preOrderNotes}
                        onChange={e => setPreOrderNotes(e.target.value)} />
                    </label>
                  </div>
                  <div className="flex" style={{ marginTop: 16, flexWrap: 'wrap' }}>
                    <button className="btn btn-primary" disabled={submitting}>{submitting ? 'Submitting…' : user ? 'Confirm pre-order' : 'Sign in to pre-order'}</button>
                    <span className="muted" style={{ fontSize: 13, alignSelf: 'center' }}>Estimated total {format(product.price_usd * preOrderQty)} · 50% deposit due after reservation</span>
                  </div>
                </form>
              )}
            </div>
          ) : null}

          <div className="flex" style={{ marginTop: 24, flexWrap: 'wrap' }}>
            {!isPreOrder && (
              <button className="btn btn-primary" onClick={handleAdd} disabled={product.stock_status === 'sold-out'}>Add to Cart</button>
            )}
            <button className="btn btn-outline" onClick={handleWishlist}>♡ Wishlist</button>
            <button className="btn btn-ghost" onClick={contactVendor}>💬 Contact Vendor</button>
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <span className="ai-tag">✦ AI Picks</span>
              <h2 style={{ marginTop: 10 }}>You may also like</h2>
              <p className="muted ai-sub">Matched on style, fabric and craft, and on what similar shoppers liked.</p>
            </div>
          </div>
          <div className="products-grid">
            {similar.map(p => <ProductCard key={p.id} product={p} showReason />)}
          </div>
        </section>
      )}

      {alsoViewed.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="section-head">
            <div>
              <span className="ai-tag">✦ Shoppers also viewed</span>
              <h2 style={{ marginTop: 10 }}>Customers who viewed this also viewed</h2>
            </div>
          </div>
          <div className="products-grid">
            {alsoViewed.map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
