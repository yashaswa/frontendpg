import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);

  // Restore session on page load
  useEffect(() => {
    api.get('/auth/me')
      .then(res => setUser(res.data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // Fetch summary once whenever the user becomes available
  // (covers both page-reload restore and fresh login)
  useEffect(() => {
    if (!user) { setSummary(null); return; }
    api.get('/dashboard/summary')
      .then(res => setSummary(res.data.summary))
      .catch(() => setSummary(null));
  }, [user]);

  // Call this after any action that changes summary data (rename PG, add floor, etc.)
  const refreshSummary = useCallback(() => {
    if (!user) return;
    api.get('/dashboard/summary')
      .then(res => setSummary(res.data.summary))
      .catch(() => setSummary(null));
  }, [user]);

  const login = (userData) => setUser(userData);

  const logout = async () => {
    await api.post('/auth/logout');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, summary, refreshSummary }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

