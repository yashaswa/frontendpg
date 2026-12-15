import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import '../styles/auth.css';

export default function Login() {
  const [mode, setMode] = useState('login'); // 'login' | 'changePassword'

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Change password state
  const [cpEmail, setCpEmail] = useState('');
  const [cpOld, setCpOld] = useState('');
  const [cpNew, setCpNew] = useState('');
  const [cpConfirm, setCpConfirm] = useState('');
  const [cpError, setCpError] = useState('');
  const [cpSuccess, setCpSuccess] = useState('');
  const [cpLoading, setCpLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      login(res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setCpError('');
    setCpSuccess('');

    if (cpNew !== cpConfirm) {
      setCpError('New passwords do not match');
      return;
    }
    if (cpNew.length < 6) {
      setCpError('New password must be at least 6 characters');
      return;
    }

    setCpLoading(true);
    try {
      const res = await api.post('/auth/change-password', {
        email: cpEmail,
        oldPassword: cpOld,
        newPassword: cpNew,
        confirmPassword: cpConfirm,
      });
      setCpSuccess('Password changed! Signing you in…');
      login(res.data.user);
      setTimeout(() => navigate('/dashboard'), 1200);
    } catch (err) {
      setCpError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setCpLoading(false);
    }
  };

  const switchToChangePassword = () => {
    setCpError('');
    setCpSuccess('');
    setCpEmail('');
    setCpOld('');
    setCpNew('');
    setCpConfirm('');
    setMode('changePassword');
  };

  const switchToLogin = () => {
    setError('');
    setMode('login');
  };

  if (mode === 'changePassword') {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1 className="auth-title">Change Password</h1>
          <p className="auth-subtitle">Enter your current password to set a new one</p>

          {cpError && <p className="auth-error">{cpError}</p>}
          {cpSuccess && <p className="auth-success">{cpSuccess}</p>}

          <form className="auth-form" onSubmit={handleChangePassword}>
            <div className="form-group">
              <label htmlFor="cp-email">Email</label>
              <input
                id="cp-email"
                type="email"
                value={cpEmail}
                onChange={e => setCpEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="cp-old">Current Password</label>
              <input
                id="cp-old"
                type="password"
                value={cpOld}
                onChange={e => setCpOld(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="cp-new">New Password</label>
              <input
                id="cp-new"
                type="password"
                value={cpNew}
                onChange={e => setCpNew(e.target.value)}
                placeholder="Min. 6 characters"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="cp-confirm">Confirm New Password</label>
              <input
                id="cp-confirm"
                type="password"
                value={cpConfirm}
                onChange={e => setCpConfirm(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <button type="submit" className="auth-btn" disabled={cpLoading || !!cpSuccess}>
              {cpLoading ? 'Changing…' : 'Change Password'}
            </button>
          </form>

          <p className="auth-link">
            <button className="auth-link-btn" onClick={switchToLogin}>Back to sign in</button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Sign in to your account</p>

        {error && <p className="auth-error">{error}</p>}

        <form className="auth-form" onSubmit={handleLogin}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
          <button type="button" className="auth-btn-secondary" onClick={switchToChangePassword}>
            Change Password
          </button>
        </form>

        <p className="auth-link">
          Don't have an account? <Link to="/signup">Sign up</Link>
        </p>
      </div>
    </div>
  );
}
