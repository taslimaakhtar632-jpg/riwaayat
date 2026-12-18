import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HeartIcon } from './icons';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { wishlistApi } from '../api/wishlist';

// Deterministic "was" price so some cards show a laam-style discount.
function discountFor(id) {
  return [0, 15, 0, 20, 10, 0, 25, 0, 30, 12, 0, 18][id % 12] || 0;
}

export default function ProductCard({ product, showReason = false }) {
  const { user } = useAuth();
  const { add } = useCart();
  const { format } = useCurrency();
  const navigate = useNavigate();
  const [wished, setWished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { ok, text } feedback for the quick button

  const price = Number(product.price_usd);
  const off = discountFor(product.id);
  const was = off ? price / (1 - off / 100) : null;

  const status = product.stock_status;
  const statusLabel = status === 'pre-order' ? 'Pre-order' : status === 'sold-out' ? 'Sold Out' : null;
  const statusClass = status === 'pre-order' ? 'preorder' : 'soldout';

  async function toggleWish(e) {
    e.preventDefault(); e.stopPropagation();
    if (!user) { navigate('/login'); return; }
    try {
      if (wished) { await wishlistApi.remove(product.id); setWished(false); }
      else { await wishlistApi.add(product.id); setWished(true); }
    } catch { /* ignore */ }
  }

  function flash(ok, text) {
    setNote({ ok, text });
    setTimeout(() => setNote(null), 3500);
  }

  async function quickAdd(e) {
    e.preventDefault(); e.stopPropagation();
    if (status === 'sold-out') return;
    // Pre-order pieces are not cart items: open the product so the shopper can
    // pick size + quantity and submit a real pre-order request.
    if (status === 'pre-order') { navigate(`/product/${product.id}?preorder=1`); return; }
    if (!user) { navigate('/login', { state: { from: `/product/${product.id}` } }); return; }
    const sizes = Array.isArray(product.sizes) ? product.sizes : (() => { try { return JSON.parse(product.sizes || '[]'); } catch { return []; } })();
    setBusy(true);
    try { await add(product.id, 1, sizes.length === 1 ? sizes[0] : null); flash(true, 'Added to cart'); }
    catch (err) { flash(false, err.response?.data?.error || 'Could not add to cart'); }
    finally { setBusy(false); }
  }

  return (
    <Link to={`/product/${product.id}`} className="pcard">
      <div className="pimg">
        {statusLabel
          ? <span className={`status-badge ${statusClass}`}>{statusLabel}</span>
          : off > 0 && <span className="disc-badge">-{off}%</span>}

        <button className={`wish ${wished ? 'active' : ''}`} onClick={toggleWish} aria-label="Wishlist">
          <HeartIcon filled={wished} width="17" height="17" />
        </button>

        <img src={product.primary_image} alt={product.name} loading="lazy" />

        {status !== 'sold-out' && (
          <button className="quick-add" onClick={quickAdd} disabled={busy}>
            {busy ? 'Adding…' : status === 'pre-order' ? 'Pre-order now' : 'Add to Cart'}
          </button>
        )}
        {note && <span className={`card-note ${note.ok ? 'ok' : 'err'}`} role="status">{note.text}</span>}
      </div>

      {product.vendor_name && <div className="pbrand">{product.vendor_name}</div>}
      <h3 className="ptitle">{product.name}</h3>
      {showReason && product.reason && <p className="ai-reason" title="Why the AI picked this">✦ {product.reason}</p>}
      <div className="pprice">
        <span className="now">{format(price)}</span>
        {was && <span className="was">{format(was)}</span>}
        {off > 0 && <span className="off">{off}% off</span>}
      </div>
    </Link>
  );
}
