import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { recommendApi } from '../api/extra';
import ProductCard from '../components/ProductCard';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';

export default function Cart() {
  const { items, subtotal, update, remove } = useCart();
  const { user } = useAuth();
  const { format } = useCurrency();
  const navigate = useNavigate();
  const shipping = 15;
  const [completeLook, setCompleteLook] = useState([]);
  const cartKey = items.map(i => i.product_id).join(',');

  // AI "Complete the look": recommendations based on what is in the cart.
  useEffect(() => {
    if (!user || !cartKey) { setCompleteLook([]); return; }
    recommendApi.forCart(4).then(d => setCompleteLook(d.items || [])).catch(() => setCompleteLook([]));
  }, [user, cartKey]);

  if (!user) {
    return (
      <div className="container section text-center">
        <h2>Your Cart</h2>
        <p className="muted">Please <Link to="/login">login</Link> to view your cart.</p>
      </div>
    );
  }

  return (
    <div className="container section">
      <h2>Shopping Cart</h2>
      {items.length === 0 ? (
        <p className="muted mt-4">Your cart is empty. <Link to="/shop">Continue shopping</Link></p>
      ) : (
        <div className="split" style={{ marginTop: 32 }}>
          <div>
            {items.map(item => (
              <div key={item.id} className="cart-line">
                <img src={item.primary_image} alt={item.name} />
                <div>
                  <strong>{item.name}</strong>
                  {item.size && <p className="muted">Size: {item.size}</p>}
                  <p>{format(item.price_usd)}</p>
                  <div className="qty-stepper mt-2">
                    <button onClick={() => update(item.id, item.qty - 1)}>−</button>
                    <span>{item.qty}</span>
                    <button onClick={() => update(item.id, item.qty + 1)}>+</button>
                  </div>
                </div>
                <div>
                  <p>{format(item.price_usd * item.qty)}</p>
                  <button className="btn btn-ghost" onClick={() => remove(item.id)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
          <div className="summary-card">
            <h3>Order Summary</h3>
            <div className="summary-row"><span>Subtotal</span><span>{format(subtotal)}</span></div>
            <div className="summary-row"><span>Shipping</span><span>{format(shipping)}</span></div>
            <div className="summary-row total"><span>Total</span><span>{format(subtotal + shipping)}</span></div>
            <button className="btn btn-primary btn-block mt-4" onClick={() => navigate('/checkout')}>
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}

      {completeLook.length > 0 && (
        <section className="section" style={{ paddingBottom: 0 }}>
          <div className="section-head">
            <div>
              <span className="ai-tag">✦ AI Picks</span>
              <h2 style={{ marginTop: 10 }}>Complete the look</h2>
            </div>
          </div>
          <div className="products-grid">
            {completeLook.map(p => <ProductCard key={p.id} product={p} showReason />)}
          </div>
        </section>
      )}
    </div>
  );
}
