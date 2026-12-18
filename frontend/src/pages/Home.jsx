import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { productsApi } from '../api/products';
import { recommendApi } from '../api/extra';
import { useAuth } from '../context/AuthContext';
import ProductCard from '../components/ProductCard';
import HeroSlider from '../components/HeroSlider';
import { getRecent } from '../utils/recent';

const CIRCLES = [
  { label: 'Pakistani', to: '/shop/pakistani', img: 'https://images.unsplash.com/photo-1773439877245-79b5ac3244a8?w=300&q=80&auto=format&fit=crop' },
  { label: 'Jamdani', to: '/shop/jamdani', img: 'https://images.unsplash.com/photo-1678705730064-a7ecbab4b3fb?w=300&q=80&auto=format&fit=crop' },
  { label: 'Bridal', to: '/shop/pakistani?sub=wedding', img: 'https://images.unsplash.com/photo-1750164874154-1bfa2d31af39?w=300&q=80&auto=format&fit=crop' },
  { label: 'Festive', to: '/shop?sort=popular', img: 'https://images.unsplash.com/photo-1747847471517-952a3eb93a89?w=300&q=80&auto=format&fit=crop' },
  { label: 'Lawn', to: '/shop/pakistani?fabric=Lawn', img: 'https://images.unsplash.com/photo-1701252072712-e939599623f2?w=300&q=80&auto=format&fit=crop' },
  { label: 'Pre-order', to: '/shop?stock=pre-order', img: 'https://images.unsplash.com/photo-1762201812658-3957eeb35b37?w=300&q=80&auto=format&fit=crop' },
];

export default function Home() {
  const { user } = useAuth();
  const [featured, setFeatured] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [personalized, setPersonalized] = useState(false);

  useEffect(() => {
    productsApi.featured().then(d => setFeatured(d.items || [])).catch(() => {});
    productsApi.list({ sort: 'newest', limit: 8 }).then(d => setNewArrivals(d.items || [])).catch(() => {});
  }, []);

  useEffect(() => {
    // Signed-in: purchases, pre-orders, wishlist, cart and views.
    // Guests: products recently viewed in this browser.
    recommendApi.forMe(8, getRecent())
      .then(d => { setRecommended(d.items || []); setPersonalized(Boolean(d.personalized)); })
      .catch(() => {});
  }, [user]);

  return (
    <>
      <HeroSlider />

      <div className="container">
        <div className="circles">
          {CIRCLES.map(c => (
            <Link to={c.to} className="circle" key={c.label}>
              <div className="ring"><img src={c.img} alt={c.label} /></div>
              <span>{c.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {recommended.length > 0 && (
        <section className="section container">
          <div className="section-head">
            <div>
              <span className="ai-tag">✦ {personalized ? 'AI Recommended for You' : 'Trending Now'}</span>
              <h2 style={{ marginTop: 10 }}>{personalized ? `Picked for ${user?.full_name ? user.full_name.split(' ')[0] : 'you'}` : 'Popular Right Now'}</h2>
              <p className="muted ai-sub">{personalized
                ? 'Based on what you viewed, saved, pre-ordered and bought. Each pick shows why it was chosen.'
                : 'Browse a few pieces and this row will learn your style.'}</p>
            </div>
            <Link to="/shop?sort=popular" className="see-all">View all →</Link>
          </div>
          <div className="products-grid">
            {recommended.map(p => <ProductCard key={p.id} product={p} showReason={personalized} />)}
          </div>
        </section>
      )}

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">Curated for You</p>
            <h2>Featured Collection</h2>
          </div>
          <Link to="/shop" className="see-all">View all →</Link>
        </div>
        <div className="products-grid">
          {featured.map(p => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      <section className="container">
        <div className="promo-grid">
          <div className="promo">
            <img src="https://images.unsplash.com/photo-1773439878577-5969ffc1b198?w=900&q=85&auto=format&fit=crop" alt="Pakistani wedding" />
            <div className="promo-body">
              <h3>Wedding Season</h3>
              <p>Baraat, Mehndi & Walima couture</p>
              <Link to="/shop/pakistani?sub=wedding" className="btn">Shop Bridal</Link>
            </div>
          </div>
          <div className="promo">
            <img src="https://images.unsplash.com/photo-1771507056578-f9675a2a8f8a?w=900&q=85&auto=format&fit=crop" alt="Jamdani sarees" />
            <div className="promo-body">
              <h3>Jamdani Heritage</h3>
              <p>Handwoven sarees from Bangladesh</p>
              <Link to="/shop/jamdani" className="btn">Shop Sarees</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">Just In</p>
            <h2>New Arrivals</h2>
          </div>
          <Link to="/shop?sort=newest" className="see-all">View all →</Link>
        </div>
        <div className="products-grid">
          {newArrivals.map(p => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>
    </>
  );
}
