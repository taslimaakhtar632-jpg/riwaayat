import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { wishlistApi } from '../api/wishlist';
import ProductCard from '../components/ProductCard';

export default function Wishlist() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    wishlistApi.get().then(d => setItems(d.items || [])).catch(() => {});
  }, []);

  return (
    <div className="container section">
      <h2>Wishlist</h2>
      {items.length === 0 ? (
        <p className="muted mt-4">No saved items. <Link to="/shop">Browse shop</Link></p>
      ) : (
        <div className="products-grid" style={{ marginTop: 32 }}>
          {items.map(item => (
            <ProductCard key={item.product_id} product={{
              id: item.product_id,
              name: item.name,
              price_usd: item.price_usd,
              primary_image: item.primary_image,
              stock_status: item.stock_status,
              vendor_name: '',
              origin: '',
            }} />
          ))}
        </div>
      )}
    </div>
  );
}
