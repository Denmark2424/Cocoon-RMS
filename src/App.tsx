import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CocoonProvider, useCocoon } from './context/CocoonContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { CocoonTypesPage } from './pages/CocoonTypesPage';
import { GradingSortPage } from './pages/GradingSortPage';
import { BatchesLotsPage } from './pages/BatchesLotsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';

const ProtectedLayout: React.FC = () => {
  const { authLoading, user, isAdmin, connectionMode } = useCocoon();

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--bg-page)',
          color: 'var(--text-muted)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <img src="/images.png" alt="Cocoon Record Management System" style={{ width: 48, height: 48 }} />
          <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>Loading...</span>
        </div>
      </div>
    );
  }

  if (connectionMode === 'supabase' && (!user || !isAdmin)) {
    return <Navigate to="/login" replace />;
  }

  return <Layout />;
};

export const App: React.FC = () => {
  return (
    <CocoonProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/types" element={<CocoonTypesPage />} />
            <Route path="/grading" element={<GradingSortPage />} />
            <Route path="/batches" element={<BatchesLotsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </CocoonProvider>
  );
};

export default App;
