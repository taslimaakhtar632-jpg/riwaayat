import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { cartApi } from '../api/cart';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [subtotal, setSubtotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) { setItems([]); setSubtotal(0); return; }
    setLoading(true);
    try {
      const { items, subtotal } = await cartApi.get();
      setItems(items); setSubtotal(subtotal);
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  async function add(product_id, qty = 1, size = null) {
    if (!user) throw new Error('Please login first');
    const data = await cartApi.add({ product_id, qty, size });
    setItems(data.items); setSubtotal(data.subtotal);
  }

  async function update(id, qty) {
    const data = await cartApi.update(id, qty);
    setItems(data.items); setSubtotal(data.subtotal);
  }

  async function remove(id) {
    const data = await cartApi.remove(id);
    setItems(data.items); setSubtotal(data.subtotal);
  }

  async function clear() {
    await cartApi.clear();
    setItems([]); setSubtotal(0);
  }

  const count = items.reduce((s, i) => s + i.qty, 0);

  return (
    <CartContext.Provider value={{ items, subtotal, count, loading, add, update, remove, clear, refresh }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
