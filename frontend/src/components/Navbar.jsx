import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { UserIcon, HeartIcon, BagIcon, MenuIcon, ChevronDown } from './icons';
import SearchSuggest from './SearchSuggest';
import NotificationBell from './NotificationBell';

const MENU = [
  {
    label: 'Pakistani', to: '/shop/pakistani',
    cols: [
      { head: 'Occasion', links: [['Bridal', '/shop/pakistani?sub=wedding'], ['Formal', '/shop/pakistani?sub=formal'], ['Festive', '/shop/pakistani?sub=festive'], ['Casual', '/shop/pakistani?sub=casual']] },
      { head: 'Fabric', links: [['Lawn', '/shop/pakistani?fabric=Lawn'], ['Chiffon', '/shop/pakistani?fabric=Chiffon'], ['Silk', '/shop/pakistani?fabric=Silk'], ['Net', '/shop/pakistani?fabric=Net']] },
      { head: 'Featured', links: [['Wedding Edit', '/shop/pakistani?sub=wedding'], ['New Arrivals', '/shop/pakistani'], ['Pre-order', '/shop/pakistani?stock=pre-order']] },
    ],
  },
  {
    label: 'Jamdani Sarees', to: '/shop/jamdani',
    cols: [
      { head: 'Type', links: [['Dhakai Jamdani', '/shop/jamdani'], ['Tangail', '/shop/jamdani'], ['Muslin', '/shop/jamdani?fabric=Muslin'], ['Half Silk', '/shop/jamdani?fabric=Half Silk']] },
      { head: 'Style', links: [['Lal Paar', '/shop/jamdani'], ['Bridal Jamdani', '/shop/jamdani'], ['Festive', '/shop/jamdani']] },
      { head: 'Heritage', links: [['Sonargaon Weavers', '/shop/jamdani'], ['UNESCO Weave', '/shop/jamdani']] },
    ],
  },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const { code, setCurrency, currencies } = useCurrency();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="header">
      <div className="announce">
        Worldwide shipping to the <strong>Middle East &amp; Southeast Asia</strong> · Free delivery over $300
      </div>

      <div className="header-main">
        <Link to="/" className="brand">Riwaa<span>yat</span></Link>

        <SearchSuggest />

        <div className="header-actions">
          <select
            className="currency-select"
            value={code}
            onChange={(e) => setCurrency(e.target.value)}
            aria-label="Currency"
          >
            {Object.keys(currencies).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <button className="menu-toggle icon-btn" onClick={() => setMobileOpen(o => !o)} aria-label="Menu">
            <MenuIcon />
          </button>

          {user && <NotificationBell />}

          {user ? (
            <Link to={user.role==='admin'?'/admin/dashboard':user.role==='vendor'?'/vendor/dashboard':'/account'} className="icon-btn">
              <UserIcon /><span className="lbl">{user.full_name.split(' ')[0]}</span>
            </Link>
          ) : (
            <Link to="/login" className="icon-btn">
              <UserIcon /><span className="lbl">Login</span>
            </Link>
          )}
          {user && (
            <Link to="/messages" className="icon-btn">
              <span className="lbl">Messages</span>
            </Link>
          )}
          <Link to="/wishlist" className="icon-btn">
            <HeartIcon /><span className="lbl">Wishlist</span>
          </Link>
          <Link to="/cart" className="icon-btn">
            <BagIcon />
            <span className="lbl">Cart</span>
            {count > 0 && <span className="count">{count}</span>}
          </Link>
          {user && (
            <button className="icon-btn" onClick={logout}>
              <span className="lbl">Logout</span>
            </button>
          )}
        </div>
      </div>

      <nav className="catnav">
        <div className="catnav-inner">
          <NavLink to="/shop" end className="catnav-link">All</NavLink>
          {MENU.map((m) => (
            <div className="catnav-item" key={m.label}>
              <NavLink to={m.to} className="catnav-link">
                {m.label} <ChevronDown />
              </NavLink>
              <div className="mega">
                {m.cols.map((col) => (
                  <div key={col.head}>
                    <h5>{col.head}</h5>
                    {col.links.map(([txt, to]) => (
                      <Link key={txt} to={to}>{txt}</Link>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <NavLink to="/shop?stock=pre-order" className="catnav-link">Pre-order</NavLink>
          <NavLink to="/track-order" className="catnav-link">Track Order</NavLink>
          <NavLink to="/support" className="catnav-link">Contact & Support</NavLink>
          <NavLink to="/shop?sort=popular" className="catnav-link sale">Best Sellers</NavLink>
        </div>
      </nav>

      {mobileOpen && (
        <div className="catnav" style={{ borderTop: '1px solid var(--line)' }}>
          <div className="container" style={{ padding: '12px 20px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Link to="/shop" onClick={() => setMobileOpen(false)}>All Products</Link>
            <Link to="/shop/pakistani" onClick={() => setMobileOpen(false)}>Pakistani Dresses</Link>
            <Link to="/shop/jamdani" onClick={() => setMobileOpen(false)}>Jamdani Sarees</Link>
            <Link to="/track-order" onClick={() => setMobileOpen(false)}>Track Order</Link>
            <Link to="/support" onClick={() => setMobileOpen(false)}>Contact & Support</Link>
            <Link to="/shop?stock=pre-order" onClick={() => setMobileOpen(false)}>Pre-order</Link>
            <Link to="/wishlist" onClick={() => setMobileOpen(false)}>Wishlist</Link>
            {user && <Link to="/account?tab=preorders" onClick={() => setMobileOpen(false)}>My pre-orders</Link>}
            {user && <Link to="/messages" onClick={() => setMobileOpen(false)}>Messages</Link>}
            {user && <button type="button" className="btn-ghost" style={{ textAlign: 'left', padding: 0, border: 0, background: 'none', font: 'inherit', cursor: 'pointer' }} onClick={() => { setMobileOpen(false); logout(); }}>Logout</button>}
          </div>
        </div>
      )}
    </header>
  );
}
