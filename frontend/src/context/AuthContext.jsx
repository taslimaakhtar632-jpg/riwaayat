import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('rw_token');
    if (!token) { setLoading(false); return; }
    authApi.me()
      .then(({ user }) => setUser(user))
      .catch(() => localStorage.removeItem('rw_token'))
      .finally(() => setLoading(false));
  }, []);

  async function login(identifier, password) {
    const { user, token } = await authApi.login({ identifier, password });
    localStorage.setItem('rw_token', token);
    setUser(user);
    return user;
  }

  async function register(data) {
    const { user, token } = await authApi.register(data);
    localStorage.setItem('rw_token', token);
    setUser(user);
    return user;
  }

  function logout() {
    localStorage.removeItem('rw_token');
    setUser(null);
  }

  async function refresh() {
    try {
      const { user } = await authApi.me();
      setUser(user);
    } catch { /* ignore */ }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
