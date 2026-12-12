import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Factory,
  FileBarChart2,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Package,
  Scale,
  Settings,
  X,
} from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/types', label: 'Cocoon Types', icon: Package },
  { to: '/grading', label: 'Grading/Sort', icon: Scale },
  { to: '/batches', label: 'Batches/Lots', icon: Factory },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC = () => {
  const { connectionMode, user, signOut, error, clearError } = useCocoon();

  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    setSidebarOpen(false);
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <img
              src="/images.png"
              alt="Cocoon Record Management System Logo"
              className="brand-logo-img"
            />
          </div>
          <div>
            <div className="brand-title">Cocoon Record Management System</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary Navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user ? (
            <button
              type="button"
              className="sidebar-auth-btn logout"
              onClick={handleLogout}
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          ) : (
            <NavLink
              to="/login"
              className="sidebar-auth-btn"
              onClick={() => setSidebarOpen(false)}
            >
              <LogIn size={16} />
              <span>Admin Login</span>
            </NavLink>
          )}
        </div>
      </aside>

      <div className="main-area">
        <main className="page-content">
          <button
            type="button"
            className="menu-btn no-print"
            style={{ marginBottom: 12 }}
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>

          {connectionMode === 'demo' && (
            <div className="banner demo no-print">
              <div>
                <strong>Demo Database Active:</strong> Records are currently stored locally in your
                browser. To connect your live Supabase database, add <code>VITE_SUPABASE_URL</code>{' '}
                and <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code> and run{' '}
                <code>supabase/schema.sql</code>.
              </div>
              <NavLink to="/settings" className="btn btn-outline btn-sm">
                Setup Guide
              </NavLink>
            </div>
          )}

          {error && (
            <div className="banner error no-print">
              <span>{error}</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={clearError}>
                <X size={14} />
              </button>
            </div>
          )}

          <Outlet />
        </main>
      </div>
    </div>
  );
};
