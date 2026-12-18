import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const SLIDES = [
  {
    eyebrow: 'New Season · Pakistani Couture',
    title: ['Bridal & Wedding', 'Collection 2026'],
    text: 'Handcrafted lehengas, mehndi chiffons & walima silks — direct from Lahore, Karachi & Multan ateliers.',
    cta: [['Shop Pakistani', '/shop/pakistani', 'btn-primary'], ['View All', '/shop', 'btn-outline']],
    img: 'https://images.unsplash.com/photo-1750164874154-1bfa2d31af39?w=1400&q=85&auto=format&fit=crop',
  },
  {
    eyebrow: 'Bangladesh Heritage',
    title: ['Dhakai Jamdani', 'Lal Paar Sarees'],
    text: 'UNESCO-recognised handloom weave from Sonargaon & Narayanganj — white body, red border, timeless elegance.',
    cta: [['Shop Jamdani', '/shop/jamdani', 'btn-primary'], ['Explore', '/shop', 'btn-outline']],
    img: 'https://images.unsplash.com/photo-1678705730064-a7ecbab4b3fb?w=1400&q=85&auto=format&fit=crop',
  },
  {
    eyebrow: 'Worldwide Delivery',
    title: ['Eid & Festive', 'Edit'],
    text: 'Lawn, chiffon & net ensembles shipped to UAE, Saudi Arabia, Malaysia, Singapore & beyond.',
    cta: [['Shop Festive', '/shop?sort=popular', 'btn-primary'], ['Best Sellers', '/shop?sort=popular', 'btn-outline']],
    img: 'https://images.unsplash.com/photo-1747847471517-952a3eb93a89?w=1400&q=85&auto=format&fit=crop',
  },
];

export default function HeroSlider() {
  const [i, setI] = useState(0);
  const go = (n) => setI((n + SLIDES.length) % SLIDES.length);

  useEffect(() => {
    const t = setInterval(() => setI((p) => (p + 1) % SLIDES.length), 6000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="hero-slider">
      {SLIDES.map((s, idx) => (
        <div className={`hero-slide ${idx === i ? 'active' : ''}`} key={idx}>
          <div className="hero-text">
            <p className="eyebrow">{s.eyebrow}</p>
            <h1>{s.title[0]}<br /><em>{s.title[1]}</em></h1>
            <p>{s.text}</p>
            <div className="hero-actions">
              {s.cta.map(([txt, to, cls]) => (
                <Link key={txt} to={to} className={`btn ${cls}`}>{txt}</Link>
              ))}
            </div>
          </div>
          <div className="hero-pic">
            <img src={s.img} alt={s.title.join(' ')} />
          </div>
        </div>
      ))}

      <button className="hero-arrow left" onClick={() => go(i - 1)} aria-label="Previous">‹</button>
      <button className="hero-arrow right" onClick={() => go(i + 1)} aria-label="Next">›</button>

      <div className="hero-dots">
        {SLIDES.map((_, idx) => (
          <button key={idx} className={idx === i ? 'on' : ''} onClick={() => setI(idx)} aria-label={`Slide ${idx + 1}`} />
        ))}
      </div>
    </section>
  );
}
