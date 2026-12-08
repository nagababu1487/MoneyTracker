import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:8080' : '')
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(value || 0))

export default function App() {
  const [page, setPage] = useState('welcome')
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState(localStorage.getItem('money_token') || '')
  const [name, setName] = useState(localStorage.getItem('money_user') || '')
  const [total, setTotal] = useState(0)
  const [items, setItems] = useState([])
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function request(path, options = {}) {
    const response = await fetch(`${API}/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers }
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || data.error || 'Something went wrong')
    return data
  }

  async function refresh(currentToken = token) {
    const headers = { Authorization: `Bearer ${currentToken}` }
    const [accountResponse, historyResponse] = await Promise.all([
      fetch(`${API}/api/account`, { headers }),
      fetch(`${API}/api/transactions`, { headers })
    ])
    if (!accountResponse.ok || !historyResponse.ok) throw new Error('Session expired. Please log in again.')
    const account = await accountResponse.json()
    setTotal(account.total)
    setItems(await historyResponse.json())
  }

  useEffect(() => {
    if (token) {
      refresh(token).then(() => setPage('dashboard')).catch(() => logout())
    }
  }, [])

  async function authenticate(event) {
    event.preventDefault()
    setBusy(true); setMessage('')
    try {
      const result = await request(`/auth/${mode}`, { method: 'POST', body: JSON.stringify({ username, password }) })
      localStorage.setItem('money_token', result.token)
      localStorage.setItem('money_user', result.username)
      setToken(result.token); setName(result.username)
      await refresh(result.token)
      setPage('dashboard')
    } catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }

  function logout() {
    localStorage.removeItem('money_token'); localStorage.removeItem('money_user')
    setToken(''); setName(''); setPage('welcome'); setItems([]); setTotal(0)
  }

  async function saveTransaction(type) {
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) { setMessage('Please enter an amount greater than zero.'); return }
    setBusy(true); setMessage('')
    try {
      await request('/transactions', { method: 'POST', body: JSON.stringify({ type, amount: value, note }) })
      setAmount(''); setNote('')
      await refresh()
      setMessage(type === 'ADD' ? 'Money added successfully.' : 'Money deducted successfully.')
    } catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }

  if (page === 'welcome' && !token) return <main className="welcome">
    <div className="welcome-glow welcome-glow-a" aria-hidden="true" />
    <div className="welcome-glow welcome-glow-b" aria-hidden="true" />
    <section className="welcome-card" aria-label="Nani Money Tracker">
      <header className="welcome-brand">
        <div className="welcome-logo" aria-hidden="true">
          <svg className="welcome-logo-ring" viewBox="0 0 48 48" fill="none">
            <rect x="2" y="2" width="44" height="44" rx="14" stroke="url(#naniLogoGrad)" strokeWidth="1.5" />
            <path d="M12 33L19 26L25 30L36 17" stroke="url(#naniLogoGrad)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" opacity="0.35" />
            <defs>
              <linearGradient id="naniLogoGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
                <stop stopColor="#5eead4" />
                <stop offset="1" stopColor="#38bdf8" />
              </linearGradient>
            </defs>
          </svg>
          <span className="welcome-logo-symbol">₹</span>
        </div>
        <div className="welcome-brand-text">
          <span className="welcome-brand-name">NANI MONEY TRACKER</span>
          <span className="welcome-brand-tag">SIMPLE • PRIVATE • ORGANIZED</span>
        </div>
      </header>

      <div className="welcome-hero">
        <p className="welcome-motto">Your Money. Your Control. Your Clarity.</p>
        <h1>Your Money,<br /><span className="hero-highlight">Clearly Tracked</span>.</h1>
        <p className="welcome-desc">Keep track of every rupee received, paid, and returned. Manage your personal finances with confidence.</p>
        <p className="welcome-subdesc">Track every amount received, every payment made, and every rupee returned. Stay financially organized with ease.</p>
      </div>

      <div className="welcome-cta-wrap">
        <button className="welcome-cta" onClick={() => { setMode('login'); setPage('auth') }}>
          <span>Get Started</span>
          <span className="cta-arrow" aria-hidden="true">→</span>
        </button>
      </div>

      <footer className="welcome-footer">
        <p className="welcome-ledger-title">Your Personal Money Ledger</p>
        <p className="welcome-ledger-sub">Made for smarter money management.</p>
      </footer>
    </section>
  </main>

  if (page === 'auth' && !token) return <main className="auth-wrap">
    <button className="back" onClick={() => setPage('welcome')}>← Back</button>
    <section className="auth-card">
      <div className="brand-icon small-icon">₹</div>
      <p className="eyebrow">MY MONEY TRACKER</p>
      <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
      <p className="muted">{mode === 'login' ? 'Sign in to view your balance.' : 'Register with a username and password.'}</p>
      <form onSubmit={authenticate}>
        <label>Username</label>
        <input value={username} onChange={e => setUsername(e.target.value)} minLength="3" maxLength="50" autoComplete="username" required placeholder="Enter username"/>
        <label>Password</label>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength="8" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required placeholder="At least 8 characters"/>
        {message && <div className="notice">{message}</div>}
        <button className="primary full" disabled={busy}>{busy ? 'Please wait...' : mode === 'login' ? 'Login securely' : 'Create account'}</button>
      </form>
      <p className="switch">{mode === 'login' ? "New here?" : 'Already registered?'} <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage('') }}>{mode === 'login' ? 'Create account' : 'Login'}</button></p>
    </section>
  </main>

  return <main className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-icon mini">₹</div><span>Money<span className="brand-light">Track</span></span></div><button className="logout" onClick={logout}>Logout</button></header>
    <section className="content">
      <div className="hello"><div><p className="eyebrow">PERSONAL LEDGER</p><h1>Hello, {name}</h1><p className="muted">Here is your current account summary.</p></div><div className="avatar">{name?.charAt(0)?.toUpperCase()}</div></div>
      <section className="balance-card">
        <div className="balance-head"><span>AVAILABLE BALANCE</span><span className="live-dot">● LIVE TOTAL</span></div>
        <div className="balance">{money(total)}</div>
        <p>Based on all your saved transactions</p>
      </section>
      <section className="action-card">
        <div className="section-heading"><div><h2>Manage money</h2><p className="muted">Record money received or returned</p></div></div>
        <label>Amount (₹)</label>
        <input className="amount-input" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="Enter amount" value={amount} onChange={e => setAmount(e.target.value)}/>
        <label>Note <span className="optional">(optional)</span></label>
        <input placeholder="e.g. Received from Ravi" maxLength="200" value={note} onChange={e => setNote(e.target.value)}/>
        <div className="actions">
          <button className="add-btn" disabled={busy} onClick={() => saveTransaction('ADD')}><span>＋</span> Add money</button>
          <button className="deduct-btn" disabled={busy} onClick={() => saveTransaction('DEDUCT')}><span>－</span> Deduct money</button>
        </div>
        {message && <div className="notice">{message}</div>}
      </section>
      <section className="history-card">
        <div className="section-heading"><div><h2>Recent transactions</h2><p className="muted">Your latest 100 records</p></div><span className="count">{items.length}</span></div>
        {items.length === 0 ? <div className="empty"><div>↗</div><strong>No transactions yet</strong><p>Your added and deducted amounts will appear here.</p></div> :
          <div className="history-list">{items.map(item => <article className="history-row" key={item.id}>
            <div className={`transaction-icon ${item.type === 'ADD' ? 'positive' : 'negative'}`}>{item.type === 'ADD' ? '↙' : '↗'}</div>
            <div className="transaction-info"><strong>{item.note || (item.type === 'ADD' ? 'Money received' : 'Money returned')}</strong><span>{new Date(item.createdAt).toLocaleString()}</span></div>
            <strong className={item.type === 'ADD' ? 'green' : 'red'}>{item.type === 'ADD' ? '+' : '−'}{money(item.amount)}</strong>
          </article>)}</div>}
      </section>
      <footer>Keep your records updated • MoneyTrack</footer>
    </section>
  </main>
}
