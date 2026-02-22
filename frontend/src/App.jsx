import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Wallet, Send, LogOut, Loader2, ArrowRightLeft, User, MessageSquare } from 'lucide-react';
import AIAssistance from './AIAssistance';

const API_BASE = 'http://localhost:5000/api';
axios.defaults.withCredentials = true;

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(null);
  const [history, setHistory] = useState([]);
  const [mode, setMode] = useState('login'); // login, register, dashboard

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Transfer states
  const [recipientEmail, setRecipientEmail] = useState('');
  const [transferAmount, setTransferAmount] = useState('');

  useEffect(() => {
    checkAuth();
  }, []);

  const fetchHistory = async () => {
    try {
      const res = await axios.get(`${API_BASE}/history`);
      setHistory(res.data.history);
    } catch (err) {
      console.error('Failed to fetch history');
    }
  };

  const checkAuth = async () => {
    try {
      const res = await axios.get(`${API_BASE}/verify`);
      setUser(res.data.customerName);
      setMode('dashboard');
      fetchHistory();
    } catch (err) {
      setMode('login');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchBalance = async () => {
    const pass = prompt('Enter your password to view balance:');
    if (!pass) return;

    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_BASE}/balance`, { password: pass });
      setBalance(res.data.balance);
    } catch (err) {
      setError(err.response?.data?.error || 'Verification failed.');
      if (err.response?.status === 401 && err.response?.data?.error !== 'Incorrect password') {
        setMode('login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await axios.post(`${API_BASE}/transfer`, {
        recipientEmail,
        amount: transferAmount
      });
      setSuccess(res.data.message);
      setBalance(null); // Reset balance so they have to fetch again
      setRecipientEmail('');
      setTransferAmount('');
      fetchHistory();
    } catch (err) {
      setError(err.response?.data?.error || 'Transfer failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_BASE}/login`, { email, password });
      setUser(res.data.customerName);
      await checkAuth();
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await axios.post(`${API_BASE}/register`, { name, email, password, initialBalance: 5000 });
      setSuccess('Registration successful! Please login.');
      setMode('login');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await axios.post(`${API_BASE}/logout`);
    setUser(null);
    setBalance(null);
    setMode('login');
  };

  if (loading && mode === 'dashboard') {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center">
        <Loader2 className="animate-spin text-primary" size={48} />
      </div>
    );
  }

  return (
    <div className="app-wrap">
      {/* Navbar */}
      <nav className="navbar">
        <div className="logo">KOD<span>BANK</span></div>
        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <span className="text-dim">Welcome, {user}</span>
            <button onClick={handleLogout} className="btn-primary" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--danger)' }}>
              <LogOut size={16} /> Logout
            </button>
          </div>
        )}
      </nav>

      <main className="fade-in">
        {mode === 'login' && (
          <div style={{ maxWidth: '400px', margin: '100px auto', padding: '20px' }}>
            <div className="glass-card" style={{ padding: '32px' }}>
              <h2 style={{ marginBottom: '24px', textAlign: 'center' }}>Member Login</h2>
              {error && <div style={{ color: 'var(--danger)', marginBottom: '16px', textAlign: 'center' }}>{error}</div>}
              {success && <div style={{ color: 'var(--success)', marginBottom: '16px', textAlign: 'center' }}>{success}</div>}
              <form onSubmit={handleLogin}>
                <input type="email" placeholder="Email Address" className="input-field" value={email} onChange={e => setEmail(e.target.value)} required />
                <input type="password" placeholder="Password" className="input-field" value={password} onChange={e => setPassword(e.target.value)} required />
                <button type="submit" className="btn-primary" style={{ width: '100%' }}>Login to Account</button>
              </form>
              <p style={{ marginTop: '20px', textAlign: 'center', color: 'var(--text-dim)', cursor: 'pointer' }} onClick={() => setMode('register')}>
                New to Kodbank? <span style={{ color: 'var(--accent)' }}>Register now</span>
              </p>
            </div>
          </div>
        )}

        {mode === 'register' && (
          <div style={{ maxWidth: '400px', margin: '80px auto', padding: '20px' }}>
            <div className="glass-card" style={{ padding: '32px' }}>
              <h2 style={{ marginBottom: '24px', textAlign: 'center' }}>Join Kodbank</h2>
              {error && <div style={{ color: 'var(--danger)', marginBottom: '16px', textAlign: 'center' }}>{error}</div>}
              <form onSubmit={handleRegister}>
                <input type="text" placeholder="Full Name" className="input-field" value={name} onChange={e => setName(e.target.value)} required />
                <input type="email" placeholder="Email Address" className="input-field" value={email} onChange={e => setEmail(e.target.value)} required />
                <input type="password" placeholder="Password" className="input-field" value={password} onChange={e => setPassword(e.target.value)} required />
                <button type="submit" className="btn-primary" style={{ width: '100%' }}>Create Account</button>
              </form>
              <p style={{ marginTop: '20px', textAlign: 'center', color: 'var(--text-dim)', cursor: 'pointer' }} onClick={() => setMode('login')}>
                Already a member? <span style={{ color: 'var(--accent)' }}>Login</span>
              </p>
            </div>
          </div>
        )}

        {mode === 'dashboard' && (
          <div className="dashboard-container">
            <div className="glass-card balance-card">
              <Wallet size={48} className="text-primary" style={{ margin: '0 auto' }} />
              <p style={{ marginTop: '16px', color: 'var(--text-dim)' }}>Account Security Active</p>

              {balance !== null ? (
                <div className="fade-in">
                  <div className="balance-amount">${balance.toLocaleString()}</div>
                  <div style={{ fontSize: '0.9rem', color: 'var(--success)', marginTop: '8px' }}>
                    Balance Verified via JWT Database (Secure)
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: '24px' }}>
                  <button onClick={handleFetchBalance} className="btn-primary" style={{ background: 'var(--accent)', color: 'black' }}>
                    Fetch Bank Balance
                  </button>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginTop: '12px' }}>
                    Clicking this will trigger a real-time JWT database verification.
                  </p>
                </div>
              )}
              {error && <div style={{ color: 'var(--danger)', marginTop: '16px' }}>{error}</div>}

              <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--glass-border)' }}>
                <button
                  onClick={() => setMode('ai_assistance')}
                  className="btn-primary"
                  style={{ width: '100%', background: 'linear-gradient(135deg, #19c37d, #10b981)', display: 'flex', alignItems: 'center', justifyCenter: 'center', gap: '8px' }}
                >
                  <MessageSquare size={18} /> Darshan AI Assistance
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div className="glass-card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                  <Send className="text-accent" />
                  <h3>Transfer Money</h3>
                </div>
                {success && mode === 'dashboard' && <div style={{ color: 'var(--success)', marginBottom: '16px', fontSize: '0.9rem' }}>{success}</div>}
                {error && mode === 'dashboard' && !balance && <div style={{ color: 'var(--danger)', marginBottom: '16px', fontSize: '0.9rem' }}>{error}</div>}
                <form onSubmit={handleTransfer}>
                  <input
                    type="email"
                    placeholder="Recipient Email"
                    className="input-field"
                    value={recipientEmail}
                    onChange={e => setRecipientEmail(e.target.value)}
                    required
                  />
                  <input
                    type="number"
                    placeholder="Amount ($)"
                    className="input-field"
                    value={transferAmount}
                    onChange={e => setTransferAmount(e.target.value)}
                    required
                    min="1"
                  />
                  <button type="submit" className="btn-primary" style={{ width: '100%' }}>Send Funds</button>
                </form>
              </div>

              <div className="glass-card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                  <ArrowRightLeft className="text-accent" />
                  <h3>Recent Activity</h3>
                </div>
                <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                  {history.length > 0 ? (
                    history.map((item) => (
                      <div key={item.transfer_id} className="fade-in" style={{ padding: '12px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>To: {item.recipient_email}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{item.timestamp}</div>
                        </div>
                        <div style={{ color: 'var(--danger)', fontWeight: '700' }}>
                          -${item.amount.toLocaleString()}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ color: 'var(--text-dim)', textAlign: 'center', marginTop: '40px' }}>
                      No recent transfers found.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {mode === 'ai_assistance' && (
          <AIAssistance onBack={() => setMode('dashboard')} userName={user} />
        )}
      </main>
    </div>
  );
}

export default App;
