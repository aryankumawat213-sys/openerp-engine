import { useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client';
import type { ThemeMode } from '../hooks/useTheme';
import type { CurrentUser, MembershipRole, Organization } from '../types/api';

interface SettingsPageProps {
  user: CurrentUser;
  organization: Organization;
  role: MembershipRole;
  theme: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
  onSessionRefresh: () => Promise<void>;
}

export function SettingsPage({
  user,
  organization,
  role,
  theme,
  onSelectTheme,
  onSessionRefresh,
}: SettingsPageProps) {
  const [profileName, setProfileName] = useState(user.name ?? '');
  const [orgName, setOrgName] = useState(organization.name);
  const [orgSlug, setOrgSlug] = useState(organization.slug);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canManageOrg = role === 'OWNER' || role === 'ADMIN';

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.updateUser(user.id, { name: profileName.trim() });
      await onSessionRefresh();
      setNotice('Profile updated.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update profile');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveOrganization(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.updateOrganization(organization.id, {
        name: orgName.trim(),
        slug: orgSlug.trim().toLowerCase(),
      });
      await onSessionRefresh();
      setNotice('Organization settings updated.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update organization');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Settings & Appearance</h2>
          <p className="page-subtitle">
            Customize your theme, profile details, and active organization metadata.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="card">
        <h3 className="card-title">Appearance Theme</h3>
        <p className="muted" style={{ marginTop: 0, marginBottom: 12, fontSize: '0.88rem' }}>
          Choose between Light and Dark mode. Your preference is saved automatically.
        </p>
        <div className="btn-row">
          <button
            type="button"
            className={`btn ${theme === 'light' ? 'btn-primary' : ''}`}
            onClick={() => onSelectTheme('light')}
          >
            ☀ Light Theme
          </button>
          <button
            type="button"
            className={`btn ${theme === 'dark' ? 'btn-primary' : ''}`}
            onClick={() => onSelectTheme('dark')}
          >
            ☾ Dark Theme
          </button>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title">Your Profile</h3>
          <form className="form-grid" onSubmit={handleSaveProfile}>
            <div className="field">
              <label>Email</label>
              <input className="input mono" disabled value={user.email} />
            </div>
            <div className="field">
              <label htmlFor="prof-name">Display Name</label>
              <input
                id="prof-name"
                className="input"
                required
                minLength={2}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Your full name"
              />
            </div>
            <div>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                Save Profile
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title">Organization Details</h3>
          {!canManageOrg ? (
            <p className="muted">Only OWNER or ADMIN roles can edit organization settings.</p>
          ) : (
            <form className="form-grid" onSubmit={handleSaveOrganization}>
              <div className="field">
                <label htmlFor="org-set-name">Organization Name</label>
                <input
                  id="org-set-name"
                  className="input"
                  required
                  minLength={2}
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="org-set-slug">Slug</label>
                <input
                  id="org-set-slug"
                  className="input mono"
                  required
                  value={orgSlug}
                  onChange={(e) => setOrgSlug(e.target.value)}
                />
              </div>
              <div>
                <button className="btn btn-primary" type="submit" disabled={busy}>
                  Save Organization
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
