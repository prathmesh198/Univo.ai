import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from '../components/Icon'
import Logo, { Mark } from '../components/Logo'
import { useAuth } from '../context/AuthContext'

const feats = [
  ['folder', 'Structured Projects', 'Organize project folders with Team Leader access controls.'],
  ['users', 'Folder Permissions', 'Grant view, upload, edit, delete & create-folder rights per member.'],
  ['check', 'Safe ZIP & Versioning', 'Track file versions, SHA-256 hashes, and safe ZIP archives.'],
  ['book', 'Real-Time Collaboration', 'Live Socket.IO team chat, upload progress, and change approvals.'],
]

/**
 * Login & Registration page for UNIVO.AI.
 * Authenticates against FastAPI /api/auth/login and /api/auth/register.
 */
export default function Login() {
  const navigate = useNavigate()
  const { login, register } = useAuth()
  const [isRegister, setIsRegister] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  /** Submit the sign-in or registration form and redirect to /home on success. */
  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password.trim() || (isRegister && !name.trim())) {
      setError('Please fill in all required fields.')
      return
    }
    setBusy(true)
    try {
      if (isRegister) {
        await register(name.trim(), email.trim(), password)
      } else {
        await login(email.trim(), password)
      }
      navigate('/home')
    } catch (err: any) {
      setError(err.message || 'Authentication failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <section className="hero">
        <div className="row" style={{ fontWeight: 800, fontSize: 22, gap: 10, position: 'absolute', top: 36, left: 80 }}>
          <Mark size={40} />
          UNIVO.AI
        </div>
        <div className="mut" style={{ letterSpacing: 3, fontSize: 12 }}>
          COLLABORATIVE TEAM WORKSPACE
        </div>
        <h1>
          One Team.
          <br />
          One Workspace.
        </h1>
        <p className="mut" style={{ maxWidth: 420, lineHeight: 1.6, fontSize: 15 }}>
          Manage projects, folder-level permissions, versioned file &amp; ZIP uploads, change approvals, and live team chat in one workspace.
        </p>
        <div className="feat">
          {feats.map((f) => (
            <div key={f[1]}>
              <div className="ic">
                <Icon n={f[0]} />
              </div>
              <b>{f[1]}</b>
              <span>{f[2]}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="lf">
        <form className="form" onSubmit={handleSubmit}>
          <div style={{ paddingBottom: 24 }}>
            <Logo size={40} />
          </div>
          <h1 style={{ fontSize: 34 }}>{isRegister ? 'Create account' : 'Welcome back'}</h1>
          <p className="sub" style={{ maxWidth: 320, fontSize: 15, marginBottom: 26 }}>
            {isRegister
              ? 'Register a new member account to join UNIVO.AI.'
              : 'Sign in to your account and continue to UNIVO.AI.'}
          </p>

          {error && <div className="banner err-txt">{error}</div>}

          {isRegister && (
            <>
              <b>Full name</b>
              <div className="field">
                <Icon n="user" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Smith"
                />
              </div>
            </>
          )}

          <b>Email address</b>
          <div className="field">
            <Icon n="mail" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
          </div>

          <b>Password</b>
          <div className="field">
            <Icon n="lock" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
          </div>

          <button className="btn" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Please wait...' : isRegister ? 'Create Account →' : 'Sign In →'}
          </button>

          <p className="mut" style={{ textAlign: 'center', marginTop: 20 }}>
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              style={{ fontWeight: 700, color: 'var(--ink)', textDecoration: 'underline' }}
              onClick={() => {
                setIsRegister(!isRegister)
                setError('')
              }}
            >
              {isRegister ? 'Sign In' : 'Register'}
            </button>
          </p>
        </form>
      </section>
    </div>
  )
}
