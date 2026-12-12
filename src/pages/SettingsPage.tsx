import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';

export const SettingsPage: React.FC = () => {
  const {
    connectionMode,
    user,
    adminProfile,
    isAdmin,
    verifyAdminCredentials,
    updateAdminCredentials,
  } = useCocoon();
  const navigate = useNavigate();

  // Step 1: Verify original credentials
  const [origEmail, setOrigEmail] = useState('');
  const [origUsername, setOrigUsername] = useState('');
  const [origPassword, setOrigPassword] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Step 2: Edit/change credentials
  const [verified, setVerified] = useState(false);
  const [verifiedPassword, setVerifiedPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);
    setVerifying(true);
    try {
      await verifyAdminCredentials({
        email: origEmail,
        username: origUsername,
        password: origPassword,
      });
      setVerifiedPassword(origPassword);
      setNewEmail(adminProfile?.email ?? origEmail.trim());
      setNewUsername(adminProfile?.username ?? origUsername.trim());
      setNewPassword('');
      setConfirmPassword('');
      setVerified(true);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Original email, username, or password is incorrect.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    if (!newEmail.trim() || !newUsername.trim()) {
      setFormError('New Email and New Username are required.');
      return;
    }

    if (newPassword && newPassword.length < 6) {
      setFormError('New Password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setFormError('New Password and Confirm New Password do not match.');
      return;
    }

    setSaving(true);
    try {
      await updateAdminCredentials({
        currentPassword: verifiedPassword,
        newEmail,
        newUsername,
        newPassword: newPassword || undefined,
      });
      setSuccessMsg('Admin email, username, and password settings have been updated.');
      setVerified(false);
      setOrigEmail('');
      setOrigUsername('');
      setOrigPassword('');
      setVerifiedPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to update admin credentials.');
    } finally {
      setSaving(false);
    }
  };

  const handleLockBack = () => {
    setVerified(false);
    setVerifiedPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setFormError(null);
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/images.png" alt="PTIR Cocoon Logo" className="header-logo" />
          <div>
            <h1 className="page-title">Settings</h1>
            <p className="page-subtitle">Admin account credentials and security</p>
          </div>
        </div>
      </div>

      <div className="card card-pad" style={{ maxWidth: 560 }}>
        {connectionMode === 'demo' ? (
          <div className="banner demo" style={{ marginBottom: 0 }}>
            <div>
              <strong>Local Demo Mode Active.</strong> Connect Supabase in <code>.env</code> and
              sign in as Admin to edit your email, username, and password.
            </div>
          </div>
        ) : !isAdmin || !user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Lock size={18} color="var(--primary)" />
              <span>Admin Login Required</span>
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Sign in as Admin first before verifying and changing your email, username, or
              password.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/login')}>
              <Lock size={15} /> Go to Admin Login
            </button>
          </div>
        ) : !verified ? (
          <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={18} color="var(--primary)" />
              <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                Step 1: Verify Original Credentials
              </h2>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Enter your current <strong>email</strong>, <strong>username</strong>, and{' '}
              <strong>password</strong> to unlock editing.
            </p>

            {formError && (
              <div className="banner error" style={{ marginBottom: 0 }}>
                {formError}
              </div>
            )}

            {successMsg && (
              <div
                className="banner"
                style={{
                  marginBottom: 0,
                  background: 'var(--primary-soft)',
                  border: '1px solid var(--primary-border)',
                  color: 'var(--primary)',
                  justifyContent: 'flex-start',
                }}
              >
                <CheckCircle2 size={16} />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="form-field">
              <label className="form-label" htmlFor="orig-email">
                Original Email
              </label>
              <input
                id="orig-email"
                type="email"
                className="text-input"
                value={origEmail}
                onChange={(e) => setOrigEmail(e.target.value)}
                placeholder="Enter current email"
                autoComplete="email"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="orig-username">
                Original Username
              </label>
              <input
                id="orig-username"
                type="text"
                className="text-input"
                value={origUsername}
                onChange={(e) => setOrigUsername(e.target.value)}
                placeholder="Enter current username"
                autoComplete="username"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="orig-password">
                Original Password
              </label>
              <input
                id="orig-password"
                type="password"
                className="text-input"
                value={origPassword}
                onChange={(e) => setOrigPassword(e.target.value)}
                placeholder="Enter current password"
                autoComplete="current-password"
                required
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="submit" className="btn btn-primary" disabled={verifying}>
                <KeyRound size={15} />
                {verifying ? 'Verifying...' : 'Verify & Continue'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={18} color="var(--primary)" />
                <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                  Step 2: Edit Email, Username &amp; Password
                </h2>
              </div>
              <span className="badge badge-optimal">Verified</span>
            </div>

            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Update your email, username, or enter a new password (leave password blank to keep
              your current password).
            </p>

            {formError && (
              <div className="banner error" style={{ marginBottom: 0 }}>
                {formError}
              </div>
            )}

            <div className="form-field">
              <label className="form-label" htmlFor="new-email">
                New Email
              </label>
              <input
                id="new-email"
                type="email"
                className="text-input"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="new-username">
                New Username
              </label>
              <input
                id="new-username"
                type="text"
                className="text-input"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="new-password">
                New Password (optional)
              </label>
              <input
                id="new-password"
                type="password"
                className="text-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Leave blank to keep current password"
                autoComplete="new-password"
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="confirm-password">
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type="password"
                className="text-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                required={Boolean(newPassword)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
              <button type="button" className="btn btn-outline" onClick={handleLockBack}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving Changes...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
