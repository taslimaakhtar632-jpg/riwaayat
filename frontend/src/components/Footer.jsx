import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <h4>Riwaayat</h4>
            <p style={{ color: '#aaa', maxWidth: 360, fontSize: 14 }}>
              International e-commerce platform for Pakistani couture & Bangladeshi
              Jamdani sarees — direct from artisans, delivered worldwide.
            </p>
          </div>
          <div>
            <h4>Shop</h4>
            <Link to="/shop/pakistani">Pakistani Dresses</Link>
            <Link to="/shop/jamdani">Jamdani Sarees</Link>
            <Link to="/shop">All Products</Link>
          </div>
          <div>
            <h4>Customer Care</h4>
            <Link to="/track-order">Track Order</Link>
            <Link to="/account">My Account</Link>
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/uat-survey">Website feedback survey</Link>
          </div>
          <div>
            <h4>Ship to</h4>
            <p style={{ color: '#aaa', fontSize: 14 }}>
              UAE · Saudi Arabia · Qatar · Oman<br />
              Malaysia · Singapore · Thailand · Vietnam<br />
              Bangladesh · Pakistan · Worldwide
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          (c) {new Date().getFullYear()} Riwaayat. Built with React + Node.js + MySQL · Payments via PayPal.
        </div>
      </div>
    </footer>
  );
}
