import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';

export const LoginPage: React.FC = () => {
  const { user, isAdmin, authLoading, connectionMode, signIn } = useCocoon();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authLoading && user && isAdmin) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(identifier.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email/username or password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-split">
      {/* Left Showcase Panel */}
      <section className="login-hero">
        <div className="login-hero-inner">
          <div className="login-hero-brand">
            <div className="login-hero-logo-box">
              <img
                src="/images.png"
                alt="Cocoon Record Management System Logo"
                className="login-hero-logo"
              />
            </div>
            <div>
              <div className="login-hero-name">Cocoon Record Management System</div>
            </div>
          </div>

          <h1 className="login-hero-title">
            One ledger.
            <br />
            Clearer harvests.
          </h1>

          <p className="login-hero-subtitle">
            A centralized cocoon record platform for tracking rearing house batches, quality
            grading, moisture checks, and silk yields in real time.
          </p>

          <div className="login-pill-row">
            <span className="login-pill pill-harvest">HARVESTS</span>
            <span className="login-pill pill-grading">GRADING</span>
            <span className="login-pill pill-batches">BATCHES</span>
            <span className="login-pill pill-reports">REPORTS</span>
          </div>
        </div>
      </section>

      {/* Right Login Form Panel */}
      <section className="login-form-panel">
        <div className="login-form-box">
          <h2 className="login-heading">Log In</h2>
          <p className="login-desc">Access Cocoon Record Management System as Admin</p>

          {connectionMode === 'demo' && (
            <div className="banner demo" style={{ marginBottom: 16 }}>
              <div>
                <strong>Local Demo Mode Active.</strong> Add your <code>VITE_SUPABASE_URL</code>{' '}
                and <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code> to enable Supabase
                Admin login.
              </div>
            </div>
          )}

          {error && (
            <div className="banner error" style={{ marginBottom: 16 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-field">
              <label className="form-label" htmlFor="login-identifier">
                Email or Username
              </label>
              <input
                id="login-identifier"
                type="text"
                className="text-input login-input"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter admin email or username"
                autoComplete="username"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                className="text-input login-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary login-submit-btn"
              disabled={busy || connectionMode === 'demo'}
            >
              <span>{busy ? 'Logging In...' : 'Log In'}</span>
              {!busy && <ArrowRight size={16} />}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
