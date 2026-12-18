import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container section text-center">
      <h2>404</h2>
      <p className="muted">Page not found.</p>
      <Link to="/" className="btn btn-primary mt-4">Go Home</Link>
    </div>
  );
}
