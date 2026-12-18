import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { productsApi } from '../api/products';
import ProductCard from '../components/ProductCard';
import { chips } from '../components/SearchSuggest';
import { useCurrency } from '../context/CurrencyContext';

function parseSizes(s) {
  if (Array.isArray(s)) return s;
  try { return JSON.parse(s || '[]'); } catch { return []; }
}

export default function Shop() {
  const { category } = useParams();
  const [params, setParams] = useSearchParams();

  const search = params.get('search') || '';
  const initialFabric = params.get('fabric') || '';
  const initialSub = params.get('sub') || '';
  const initialStock = params.get('stock') || '';

  const { format } = useCurrency();
  const [sort, setSort] = useState(params.get('sort') || (search ? 'relevance' : 'newest'));
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);

  // client-side filter state
  const [fabrics, setFabrics] = useState(initialFabric ? [initialFabric] : []);
  const [subs, setSubs] = useState(initialSub ? [initialSub] : []);
  const [stock, setStock] = useState(initialStock ? [initialStock] : []);
  const [sizes, setSizes] = useState([]);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');

  // Keep the filters in step with the URL (e.g. clicking "Pre-order" in the
  // menu while already on the shop page).
  useEffect(() => { setStock(initialStock ? [initialStock] : []); }, [initialStock]);
  useEffect(() => { setFabrics(initialFabric ? [initialFabric] : []); }, [initialFabric]);
  useEffect(() => { setSubs(initialSub ? [initialSub] : []); }, [initialSub]);
  useEffect(() => {
    if (search && sort === 'newest' && !params.get('sort')) setSort('relevance');
    if (!search && sort === 'relevance') setSort('newest');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const title =
    category === 'pakistani' ? 'Pakistani Dresses' :
    category === 'jamdani'   ? 'Jamdani Sarees' :
    search ? `Search: "${search}"` : 'All Products';

  useEffect(() => {
    setLoading(true);
    productsApi.list({ category, search: search || undefined, sort, limit: 60 })
      .then(setData)
      .finally(() => setLoading(false));
  }, [category, search, sort]);

  // keep sort in URL
  useEffect(() => {
    const next = new URLSearchParams(params);
    if (sort && sort !== 'newest' && sort !== 'relevance') next.set('sort', sort); else next.delete('sort');
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort]);

  const allFabrics = useMemo(
    () => [...new Set(data.items.map(p => p.fabric).filter(Boolean))], [data.items]);
  const allSubs = useMemo(
    () => [...new Set(data.items.map(p => p.subcategory).filter(Boolean))], [data.items]);
  const allSizes = useMemo(
    () => [...new Set(data.items.flatMap(p => parseSizes(p.sizes)))], [data.items]);

  const filtered = useMemo(() => {
    return data.items.filter(p => {
      if (fabrics.length && !fabrics.includes(p.fabric)) return false;
      if (subs.length && !subs.includes(p.subcategory)) return false;
      if (stock.length && !stock.includes(p.stock_status)) return false;
      if (sizes.length && !parseSizes(p.sizes).some(s => sizes.includes(s))) return false;
      const price = Number(p.price_usd);
      if (priceMin && price < Number(priceMin)) return false;
      if (priceMax && price > Number(priceMax)) return false;
      return true;
    });
  }, [data.items, fabrics, subs, stock, sizes, priceMin, priceMax]);

  const toggle = (val, list, setList) =>
    setList(list.includes(val) ? list.filter(v => v !== val) : [...list, val]);

  function clearAll() {
    setFabrics([]); setSubs([]); setStock([]); setSizes([]); setPriceMin(''); setPriceMax('');
  }

  const activeCount = fabrics.length + subs.length + stock.length + sizes.length +
    (priceMin ? 1 : 0) + (priceMax ? 1 : 0);

  return (
    <div className="container">
      <div className="section-head" style={{ paddingTop: 32 }}>
        <div>
          <p className="eyebrow">Shop</p>
          <h2>{title}</h2>
        </div>
      </div>

      <div className="shop-layout">
        <aside className="filters-side">
          <div className="filter-block" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Filters</strong>
            {activeCount > 0 && <button className="clear-filters" onClick={clearAll}>Clear ({activeCount})</button>}
          </div>

          {allSubs.length > 0 && (
            <div className="filter-block">
              <h4>Category</h4>
              {allSubs.map(s => (
                <label className="filter-opt" key={s}>
                  <input type="checkbox" checked={subs.includes(s)} onChange={() => toggle(s, subs, setSubs)} />
                  {s[0].toUpperCase() + s.slice(1)}
                </label>
              ))}
            </div>
          )}

          {allFabrics.length > 0 && (
            <div className="filter-block">
              <h4>Fabric</h4>
              {allFabrics.map(f => (
                <label className="filter-opt" key={f}>
                  <input type="checkbox" checked={fabrics.includes(f)} onChange={() => toggle(f, fabrics, setFabrics)} />
                  {f}
                </label>
              ))}
            </div>
          )}

          {allSizes.length > 0 && (
            <div className="filter-block">
              <h4>Size</h4>
              <div className="chip-row">
                {allSizes.map(s => (
                  <button key={s} className={`chip ${sizes.includes(s) ? 'on' : ''}`} onClick={() => toggle(s, sizes, setSizes)}>{s}</button>
                ))}
              </div>
            </div>
          )}

          <div className="filter-block">
            <h4>Availability</h4>
            {[['in-stock', 'In Stock'], ['pre-order', 'Pre-order'], ['sold-out', 'Sold Out']].map(([v, l]) => (
              <label className="filter-opt" key={v}>
                <input type="checkbox" checked={stock.includes(v)} onChange={() => toggle(v, stock, setStock)} />
                {l}
              </label>
            ))}
          </div>

          <div className="filter-block">
            <h4>Price (USD)</h4>
            <div className="price-inputs">
              <input type="number" placeholder="Min" value={priceMin} onChange={e => setPriceMin(e.target.value)} />
              <span>—</span>
              <input type="number" placeholder="Max" value={priceMax} onChange={e => setPriceMax(e.target.value)} />
            </div>
          </div>
        </aside>

        <div>
          <div className="shop-toolbar">
            <span className="count">{loading ? 'Loading…' : `${filtered.length} product${filtered.length !== 1 ? 's' : ''}`}</span>
            <select value={sort} onChange={e => setSort(e.target.value)}>
              {search && <option value="relevance">Best match (AI)</option>}
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>

          {search && !loading && (data.search_meta?.corrected || chips(data.search_meta?.interpreted, format).length > 0) && (
            <div className="search-banner">
              <span className="ai-tag">✦ Smart search</span>
              {data.search_meta?.corrected && <span>Showing results for <strong>“{data.search_meta.corrected}”</strong> (you typed “{search}”)</span>}
              {chips(data.search_meta?.interpreted, format).map(c => <span key={c} className="search-chip">{c}</span>)}
            </div>
          )}

          {loading ? (
            <p className="text-center muted">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-center muted" style={{ padding: 40 }}>No products match your filters.</p>
          ) : (
            <div className="products-grid">
              {filtered.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
