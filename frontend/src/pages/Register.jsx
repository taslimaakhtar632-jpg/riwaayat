import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', country: '', city: '' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setErr('');
    setLoading(true);
    try {
      await register(form);
      navigate('/account');
    } catch (error) {
      setErr(error.response?.data?.error || 'Registration failed.');
    } finally { setLoading(false); }
  }

  return (
    <div className="container section" style={{ maxWidth: 480, margin: '0 auto' }}>
      <h2 className="text-center">Create Account</h2>
      <p className="text-center muted">Register with an email address or a phone number.</p>
      {err && <div className="alert alert-error mt-4">{err}</div>}
      <form className="form-stack mt-4" onSubmit={handleSubmit} style={{ margin: '32px auto 0' }}>
        {[
          ['full_name', 'Full name', 'text', true],
          ['email', 'Email address (optional)', 'email', false],
          ['phone', 'Phone number with country code (optional)', 'tel', false],
          ['password', 'Password (minimum 8 characters)', 'password', true],
          ['country', 'Country', 'text', false],
          ['city', 'City', 'text', false],
        ].map(([key, label, type, required]) => (
          <div key={key}>
            <label className="label">{label}</label>
            <input className="input" type={type} value={form[key]} onChange={event => set(key, event.target.value)} required={required} />
          </div>
        ))}
        <button className="btn btn-primary btn-block" disabled={loading}>{loading ? 'Creating…' : 'Register'}</button>
      </form>
      <p className="text-center mt-4 muted">Already have an account? <Link to="/login">Login</Link></p>
    </div>
  );
}
