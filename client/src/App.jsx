import React, { useState, useEffect } from 'react';
import PublicAsset from './components/PublicAsset';
import Dashboard from './components/Dashboard';

export default function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [authView, setAuthView] = useState('login'); // 'login' or 'register'
  
  // Auth Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Technician');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');

  // Synchronize route paths
  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  // Fetch logged in user profile on load
  useEffect(() => {
    if (token) {
      fetch('http://localhost:5000/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(res => {
        if (!res.ok) throw new Error('Session expired');
        return res.json();
      })
      .then(data => {
        setUser(data.user);
      })
      .catch(() => {
        handleLogout();
      });
    }
  }, [token]);

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
    navigate('/');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Login failed');
      
      localStorage.setItem('token', data.token);
      setToken(data.token);
      setUser(data.user);
      setUsername('');
      setPassword('');
      navigate('/dashboard');
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    try {
      const response = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role, name, contact })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Registration failed');
      
      setAuthSuccess('Registration successful! You can now log in.');
      setAuthView('login');
      setUsername('');
      setPassword('');
      setName('');
      setContact('');
    } catch (err) {
      setAuthError(err.message);
    }
  };

  // Route: Public Asset Screen (e.g. /asset/AST-101)
  const isAssetRoute = currentPath.startsWith('/asset/');
  if (isAssetRoute) {
    const assetCode = currentPath.split('/')[2];
    return <PublicAsset assetCode={assetCode} navigate={navigate} />;
  }

  return (
    <div>
      {/* Navigation Header */}
      <header className="navbar glass">
        <div className="brand" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
          <span style={{ fontSize: '1.8rem', marginRight: '0.2rem' }}>⚙️</span>
          MaintainIQ
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          {user ? (
            <>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Welcome, <strong>{user.name}</strong> ({user.role})
              </span>
              <button className="btn btn-secondary" onClick={() => navigate('/dashboard')}>
                Dashboard
              </button>
              <button className="btn btn-danger" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            currentPath !== '/login' && (
              <button className="btn btn-primary" onClick={() => navigate('/login')}>
                Staff Login
              </button>
            )
          )}
        </div>
      </header>

      {/* Main Routing Container */}
      <main className="container animate-fade-in">
        {currentPath === '/' && (
          <div style={{ textAlign: 'center', padding: '4rem 1rem', maxWidth: '800px', margin: '0 auto' }}>
            <h1 style={{ fontSize: '3rem', fontWeight: 800, marginBottom: '1.5rem', lineHeight: 1.1 }}>
              AI-Powered QR Maintenance & <br/>
              <span style={{ background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Asset History Platform
              </span>
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.2rem', marginBottom: '2.5rem', fontWeight: 300 }}>
              Provide your physical assets with a permanent digital record, a public scan-to-report workflow, and intelligent AI issue triage.
            </p>
            
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '4rem' }}>
              <button className="btn btn-primary" style={{ padding: '0.85rem 2rem', fontSize: '1rem' }} onClick={() => navigate('/login')}>
                Open Staff Portal
              </button>
              <button className="btn btn-secondary" style={{ padding: '0.85rem 2rem', fontSize: '1rem' }} onClick={() => navigate('/asset/AST-101')}>
                View Demo Asset Public Page (AST-101)
              </button>
            </div>

            {/* Features Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', textAlign: 'left' }}>
              <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
                <span style={{ fontSize: '2rem' }}>📱</span>
                <h3 style={{ margin: '0.75rem 0 0.5rem', fontWeight: 700 }}>QR Entry Point</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Scan and report issues instantly without downloading apps or creating public logins.</p>
              </div>
              <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
                <span style={{ fontSize: '2rem' }}>🧠</span>
                <h3 style={{ margin: '0.75rem 0 0.5rem', fontWeight: 700 }}>AI Issue Triage</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Converts messy user descriptions into structured causes, priorities, and check routines.</p>
              </div>
              <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
                <span style={{ fontSize: '2rem' }}>📋</span>
                <h3 style={{ margin: '0.75rem 0 0.5rem', fontWeight: 700 }}>Asset Timelines</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Immutable logs capture reporting, technician assignment, costs, and resolution history.</p>
              </div>
            </div>
          </div>
        )}

        {currentPath === '/login' && !user && (
          <div style={{ maxWidth: '400px', margin: '4rem auto' }}>
            <div className="glass" style={{ padding: '2.5rem', borderRadius: 'var(--radius-lg)' }}>
              {authView === 'login' ? (
                <>
                  <h2 style={{ marginBottom: '1.5rem', fontWeight: 700 }}>Staff Portal Login</h2>
                  {authError && <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#fee2e2', padding: '0.75rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', border: '1px solid rgba(239, 68, 68, 0.3)', fontSize: '0.9rem' }}>{authError}</div>}
                  {authSuccess && <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#fee2e2', padding: '0.75rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', border: '1px solid rgba(16, 185, 129, 0.3)', fontSize: '0.9rem' }}>{authSuccess}</div>}
                  
                  <form onSubmit={handleLogin}>
                    <div className="form-group">
                      <label>Username</label>
                      <input type="text" className="form-control" value={username} onChange={e => setUsername(e.target.value)} required placeholder="e.g. admin" />
                    </div>
                    <div className="form-group">
                      <label>Password</label>
                      <input type="password" className="form-control" value={password} onChange={e => setPassword(e.target.value)} required placeholder="e.g. admin123" />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
                      Sign In
                    </button>
                  </form>
                  <p style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Demo Credentials:<br/>
                    Admin: <code>admin</code> / <code>admin123</code><br/>
                    Tech: <code>tech1</code> / <code>tech123</code>
                  </p>
                  <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '1.5rem', paddingTop: '1rem', textAlign: 'center', fontSize: '0.85rem' }}>
                    Need an account? <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }} onClick={() => { setAuthView('register'); setAuthError(''); }}>Register here</span>
                  </div>
                </>
              ) : (
                <>
                  <h2 style={{ marginBottom: '1.5rem', fontWeight: 700 }}>Register New Staff</h2>
                  {authError && <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#fee2e2', padding: '0.75rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', border: '1px solid rgba(239, 68, 68, 0.3)', fontSize: '0.9rem' }}>{authError}</div>}
                  
                  <form onSubmit={handleRegister}>
                    <div className="form-group">
                      <label>Full Name</label>
                      <input type="text" className="form-control" value={name} onChange={e => setName(e.target.value)} required placeholder="John Doe" />
                    </div>
                    <div className="form-group">
                      <label>Username</label>
                      <input type="text" className="form-control" value={username} onChange={e => setUsername(e.target.value)} required placeholder="johndoe" />
                    </div>
                    <div className="form-group">
                      <label>Password</label>
                      <input type="password" className="form-control" value={password} onChange={e => setPassword(e.target.value)} required placeholder="Min 6 characters" />
                    </div>
                    <div className="form-group">
                      <label>Role</label>
                      <select className="form-control" value={role} onChange={e => setRole(e.target.value)}>
                        <option value="Admin">Administrator</option>
                        <option value="Technician">Technician</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Contact Email / Phone</label>
                      <input type="text" className="form-control" value={contact} onChange={e => setContact(e.target.value)} placeholder="email@domain.com" />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
                      Register Account
                    </button>
                  </form>
                  <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '1.5rem', paddingTop: '1rem', textAlign: 'center', fontSize: '0.85rem' }}>
                    Already registered? <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }} onClick={() => { setAuthView('login'); setAuthError(''); }}>Login here</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {currentPath === '/dashboard' && user && (
          <Dashboard token={token} user={user} navigate={navigate} />
        )}
      </main>
    </div>
  );
}
