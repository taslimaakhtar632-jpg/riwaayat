import { Link } from 'react-router-dom';
import ProductCard from './ProductCard';

export default function ProductRail({ eyebrow, title, items = [], seeAll }) {
  if (!items.length) return null;
  return (
    <section className="rec-section container">
      <div className="section-head">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2>{title}</h2>
        </div>
        {seeAll && <Link to={seeAll} className="see-all">View all →</Link>}
      </div>
      <div className="products-grid">
        {items.map(p => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );
}
