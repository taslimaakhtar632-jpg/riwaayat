import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { SearchIcon } from './icons';
import { recommendApi } from '../api/extra';
import { useCurrency } from '../context/CurrencyContext';

// Human-readable chips for filters the AI understood in the query.
export function chips(interpreted = {}, format = (v) => `$${v}`) {
  const out = [];
  if (interpreted.minPrice != null && interpreted.maxPrice != null) out.push(`${format(interpreted.minPrice)} – ${format(interpreted.maxPrice)}`);
  else if (interpreted.maxPrice != null) out.push(`Under ${format(interpreted.maxPrice)}`);
  else if (interpreted.minPrice != null) out.push(`Over ${format(interpreted.minPrice)}`);
  if (interpreted.stock === 'pre-order') out.push('Pre-order only');
  if (interpreted.stock === 'in-stock') out.push('In stock');
  if (interpreted.sort === 'price-asc') out.push('Lowest price first');
  if (interpreted.sort === 'price-desc') out.push('Premium first');
  return out;
}

export default function SearchSuggest() {
  const navigate = useNavigate();
  const { format } = useCurrency();
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ corrected: null, interpreted: {} });
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const timer = useRef(null);

  // Debounced smart-search suggestions.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (q.trim().length < 2) { setItems([]); setMeta({ corrected: null, interpreted: {} }); return; }
    timer.current = setTimeout(() => {
      recommendApi.suggest(q.trim(), 6)
        .then(({ items, corrected, interpreted }) => { setItems(items || []); setMeta({ corrected, interpreted: interpreted || {} }); setOpen(true); })
        .catch(() => {});
    }, 220);
    return () => timer.current && clearTimeout(timer.current);
  }, [q]);

  useEffect(() => {
    const onClick = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  function submit(e) {
    e.preventDefault();
    setOpen(false);
    const term = q.trim();
    navigate(term ? `/shop?search=${encodeURIComponent(term)}` : '/shop');
  }

  function pick(id) {
    setOpen(false); setQ('');
    navigate(`/product/${id}`);
  }

  return (
    <div className="search-wrap" ref={boxRef}>
      <form className="search-box" onSubmit={submit}>
        <SearchIcon />
        <input
          placeholder="Search for dresses, sarees, fabrics…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => items.length && setOpen(true)}
        />
      </form>

      {open && (items.length > 0 || q.trim().length >= 2) && (
        <div className="search-drop">
          <div className="search-drop-head">
            <span>✦ Smart search</span>
            {meta.corrected && <span className="search-hint">Showing results for “{meta.corrected}”</span>}
          </div>
          {chips(meta.interpreted, format).length > 0 && (
            <div className="search-chips">{chips(meta.interpreted, format).map(c => <span key={c} className="search-chip">{c}</span>)}</div>
          )}
          {items.length === 0 && <div className="search-empty">No matches yet — try “red jamdani under 300” or “bridal lehenga”.</div>}
          {items.map((p) => (
            <button key={p.id} className="search-item" onClick={() => pick(p.id)}>
              <img src={p.primary_image} alt={p.name} />
              <div className="si-info">
                <span className="si-name">{p.name}</span>
                <span className="si-meta">{p.vendor_name} · {p.category}</span>
              </div>
              <span className="si-price">{format(p.price_usd)}</span>
            </button>
          ))}
          {items.length > 0 && (
            <button className="search-all" onClick={submit}>
              See all results for “{q}”
            </button>
          )}
        </div>
      )}
    </div>
  );
}
