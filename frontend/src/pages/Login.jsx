import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/account';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErr('');
    setLoading(true);
    try {
      const user = await login(identifier, password);
      const safeFrom = from.startsWith('/') && !from.startsWith('//') ? from : '/account';
      const destination = safeFrom.startsWith('/support') || safeFrom.startsWith('/messages') ? safeFrom : user.role === 'admin' ? '/admin/dashboard' : user.role === 'vendor' ? '/vendor/dashboard' : safeFrom;
      navigate(destination, { replace: true });
    } catch (error) {
      setErr(error.response?.data?.error || 'Login failed.');
    } finally { setLoading(false); }
  }

  return (
    <div className="container section" style={{ maxWidth: 480, margin: '0 auto' }}>
      <h2 className="text-center">Welcome Back</h2>
      <p className="text-center muted">Sign in with your email address or phone number.</p>
      {err && <div className="alert alert-error mt-4">{err}</div>}
      <form className="form-stack mt-4" onSubmit={handleSubmit} style={{ margin: '32px auto 0' }}>
        <div>
          <label className="label">Email or phone number</label>
          <input className="input" type="text" autoComplete="username" value={identifier} onChange={event => setIdentifier(event.target.value)} required />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />
        </div>
        <button className="btn btn-primary btn-block" disabled={loading}>{loading ? 'Signing in…' : 'Sign In'}</button>
      </form>
      <p className="text-center mt-4 muted">No account? <Link to="/register">Register</Link></p>
    </div>
  );
}
