import { FormEvent, useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  ChevronRight,
  DatabaseBackup,
  History,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { api } from './api';
import type { Product } from './types';
import { ActivityPage } from './pages/Activity';
import { Backups } from './pages/Backups';
import { Dashboard } from './pages/Dashboard';
import { Inventory } from './pages/Inventory';
import { ProductEditor } from './pages/ProductEditor';
import { Products } from './pages/Products';
import { Publishing } from './pages/Publishing';
import { SettingsPage } from './pages/Settings';

type Page = 'Dashboard' | 'Products' | 'Add Product' | 'Inventory' | 'Publishing' | 'Activity' | 'Backups' | 'Settings';
type AuthState = 'loading' | 'setup' | 'login' | 'ready';

const navigation: Array<[Page, typeof LayoutDashboard]> = [
  ['Dashboard', LayoutDashboard],
  ['Products', Package],
  ['Add Product', Plus],
  ['Inventory', Boxes],
  ['Publishing', UploadCloud],
  ['Activity', History],
  ['Backups', DatabaseBackup],
  ['Settings', Settings],
];

const pageTitles: Record<Page, string> = {
  Dashboard: 'Overview',
  Products: 'Products',
  'Add Product': 'Product editor',
  Inventory: 'Inventory',
  Publishing: 'Publishing desk',
  Activity: 'Activity',
  Backups: 'Backups',
  Settings: 'Settings',
};

export default function App() {
  const [authState, setAuthState] = useState<AuthState>('loading');
  const [username, setUsername] = useState('');
  const [page, setPage] = useState<Page>('Dashboard');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [flash, setFlash] = useState('');
  const [bootError, setBootError] = useState('');
  const [runtime, setRuntime] = useState<'cloud' | 'local'>('local');
  const cloud = runtime === 'cloud';

  async function checkStatus() {
    setBootError('');
    try {
      const status = await api<{ setupRequired: boolean; authenticated: boolean; username: string | null; runtime?: 'cloud' | 'local' }>('/api/status');
      setRuntime(status.runtime === 'cloud' ? 'cloud' : 'local');
      if (status.setupRequired) setAuthState('setup');
      else if (status.authenticated) {
        setUsername(status.username || '');
        setAuthState('ready');
      } else setAuthState('login');
    } catch (reason) {
      setBootError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  useEffect(() => { void checkStatus(); }, []);

  function navigate(nextPage: Page) {
    setFlash('');
    if (nextPage === 'Add Product') setSelectedProduct(null);
    setPage(nextPage);
  }

  async function logout() {
    try { await api('/api/logout', { method: 'POST' }); } catch { /* session will still clear locally */ }
    setUsername('');
    setPage('Dashboard');
    setFlash('');
    setAuthState('login');
  }

  if (authState === 'loading') {
    return (
      <main className="boot-screen">
        <img src="/dioc-logo.svg" alt="DIOC" className="boot-logo" />
        {bootError ? (
          <>
            <p className="error-copy" role="alert">Could not open the workspace: {bootError}</p>
            <button className="primary" type="button" onClick={() => void checkStatus()}>Retry</button>
          </>
        ) : <p>Opening DIOC Studio?</p>}
      </main>
    );
  }

  if (authState === 'setup') {
    return <Setup onComplete={() => setAuthState('login')} />;
  }

  if (authState === 'login') {
    return <Login notice={flash} onSuccess={(name) => { setUsername(name); setFlash(''); setAuthState('ready'); }} />;
  }

  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <div className="studio-brand">
          <img src="/dioc-logo.svg" alt="DIOC" className="brand-logo" />
          <span className="brand-sub">STUDIO</span>
        </div>
        <p className="sidebar-caption">{cloud ? 'Cloud workspace' : 'Local workspace'}</p>
        <nav className="studio-nav" aria-label="Studio navigation">
          {navigation.map(([label, Icon]) => (
            <button
              type="button"
              key={label}
              className={page === label || (label === 'Products' && page === 'Add Product') ? 'active' : ''}
              onClick={() => navigate(label)}
            >
              <Icon size={16} />
              <span>{label === 'Add Product' ? 'New product' : label}</span>
              <ChevronRight size={14} className="nav-chevron" />
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar">{username.slice(0, 1).toUpperCase()}</span>
            <div><strong>{username}</strong><small>Administrator</small></div>
          </div>
          <button type="button" className="lock-button" onClick={() => void logout()}><LogOut size={15} /> Lock workspace</button>
        </div>
      </aside>

      <div className="studio-main">
        <header className="studio-topbar">
          <div>
            <small>{pageTitles[page]}</small>
            <span className="topbar-divider" />
            <span className="local-pill"><span className="live-dot" /> {cloud ? 'Saved in Cloudflare' : 'Saved on this device'}</span>
          </div>
          <div className="topbar-right"><ShieldCheck size={15} /> {cloud ? 'Secure admin session' : 'Private local session'}</div>
        </header>
        <main className="studio-workspace">
          {flash && <div className="notice success" role="status">{flash}</div>}
          {page === 'Dashboard' && <Dashboard onNavigate={navigate} />}
          {page === 'Products' && (
            <Products
              refreshKey={refreshKey}
              onAdd={() => { setSelectedProduct(null); setPage('Add Product'); }}
              onEdit={(product) => { setSelectedProduct(product); setPage('Add Product'); }}
            />
          )}
          {page === 'Add Product' && (
            <ProductEditor
              key={selectedProduct?.id || 'new'}
              product={selectedProduct}
              onCancel={() => { setSelectedProduct(null); setPage('Products'); }}
              onSaved={(message) => {
                setFlash(message);
                setRefreshKey((value) => value + 1);
                setSelectedProduct(null);
                setPage('Products');
              }}
            />
          )}
          {page === 'Inventory' && <Inventory refreshKey={refreshKey} />}
          {page === 'Publishing' && <Publishing cloud={cloud} onOpenSettings={() => navigate('Settings')} />}
          {page === 'Activity' && <ActivityPage />}
          {page === 'Backups' && (
            <Backups onRestored={() => {
              setFlash('Backup restored. Sign in again to continue.');
              setUsername('');
              setPage('Dashboard');
              setAuthState('login');
            }} />
          )}
          {page === 'Settings' && <SettingsPage cloud={cloud} />}
        </main>
      </div>
    </div>
  );
}

function Setup({ onComplete }: { onComplete: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function createAdministrator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password !== confirmation) { setError('The passwords do not match.'); return; }
    setBusy(true);
    try {
      const result = await api<{ recoveryKey: string }>('/api/setup', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setRecoveryKey(result.recoveryKey);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  }

  if (recoveryKey) {
    return (
      <main className="auth-screen">
        <section className="auth-card">
          <div className="auth-brand"><img src="/dioc-logo.svg" alt="DIOC" /><span>STUDIO</span></div>
          <p className="eyebrow">One-time recovery key</p>
          <h1>Keep this key somewhere safe.</h1>
          <p>This key is shown once and is required to recover your administrator password.</p>
          <code className="recovery-key">{recoveryKey}</code>
          <label className="check-row"><input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} /> I have stored this key privately.</label>
          <button className="primary full" type="button" disabled={!saved} onClick={onComplete}>Continue to sign in</button>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand"><img src="/dioc-logo.svg" alt="DIOC" /><span>STUDIO</span></div>
        <p className="eyebrow">Private workspace setup</p>
        <h1>Create your administrator account.</h1>
        <p>Your catalogue and account are stored securely in your admin workspace. Choose a password only you know.</p>
        <form className="stack-form" onSubmit={createAdministrator}>
          <label className="field">Administrator name
            <input required autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} />
          </label>
          <label className="field">Password
            <input required type="password" minLength={12} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <label className="field">Confirm password
            <input required type="password" minLength={12} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
          </label>
          {error && <p className="error-copy" role="alert">{error}</p>}
          <button className="primary full" type="submit" disabled={busy || !username.trim() || password.length < 12 || password !== confirmation}>
            {busy ? 'Creating account…' : 'Create administrator'}
          </button>
          <small className="field-hint">Use at least 12 characters. Passwords are protected with strong hashing.</small>
        </form>
      </section>
    </main>
  );
}

function Login({ notice, onSuccess }: { notice?: string; onSuccess: (username: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [recovering, setRecovering] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [replacementKey, setReplacementKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api<{ username: string }>('/api/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      onSuccess(result.username);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  }

  async function recover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api<{ recoveryKey: string }>('/api/recover', {
        method: 'POST',
        body: JSON.stringify({ username, recoveryKey, newPassword }),
      });
      setReplacementKey(result.recoveryKey);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  }

  if (replacementKey) {
    return (
      <main className="auth-screen">
        <section className="auth-card">
          <div className="auth-brand"><img src="/dioc-logo.svg" alt="DIOC" /><span>STUDIO</span></div>
          <p className="eyebrow">Recovery complete</p>
          <h1>Your replacement key.</h1>
          <p>The previous key has been invalidated. Store this new key securely.</p>
          <code className="recovery-key">{replacementKey}</code>
          <button className="primary full" type="button" onClick={() => { setReplacementKey(''); setRecovering(false); setRecoveryKey(''); setNewPassword(''); setPassword(''); }}>Return to sign in</button>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand"><img src="/dioc-logo.svg" alt="DIOC" /><span>STUDIO</span></div>
        <p className="eyebrow">DIOC Studio ? Private access</p>
        <h1>{recovering ? 'Recover your account.' : 'Welcome back.'}</h1>
        <p>Products, stock and backups are protected by your administrator sign-in.</p>
        {notice && <p className="notice success" role="status">{notice}</p>}
        <form className="stack-form" onSubmit={recovering ? recover : signIn}>
          <label className="field">Administrator name
            <input required autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} />
          </label>
          {recovering ? (
            <>
              <label className="field">Recovery key
                <input required autoComplete="off" value={recoveryKey} onChange={(event) => setRecoveryKey(event.target.value)} />
              </label>
              <label className="field">New password
                <input required type="password" minLength={12} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
              </label>
            </>
          ) : (
            <label className="field">Password
              <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
          )}
          {error && <p className="error-copy" role="alert">{error}</p>}
          <button className="primary full" type="submit" disabled={busy || (recovering ? !recoveryKey || newPassword.length < 12 : !password)}>
            {busy ? 'Please wait…' : recovering ? 'Reset password securely' : 'Unlock workspace'}
          </button>
        </form>
        <button className="link-button" type="button" onClick={() => { setRecovering(!recovering); setError(''); }}>
          {recovering ? 'Return to sign in' : 'Use recovery key'}
        </button>
      </section>
    </main>
  );
}
