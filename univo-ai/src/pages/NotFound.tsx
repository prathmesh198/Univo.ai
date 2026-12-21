import { useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'

/**
 * 404 Not Found page displaying the custom UNIVO.AI 404 graphic
 * and a button to return to the workspace or login screen.
 */
export default function NotFound() {
  const navigate = useNavigate()
  const { user } = useAuth()

  /** Navigate the user back to their active home workspace or login page. */
  function handleGoBack(): void {
    navigate(user ? '/home' : '/login')
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: "url('/bg-wave.png') center / cover no-repeat",
      }}
    >
      <div className="card" style={{ maxWidth: 480, width: '100%', textAlign: 'center', padding: '38px 32px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
          <Logo size={36} />
        </div>
        <img
          src="/404.png"
          alt="404 Not Found"
          style={{ width: '100%', maxWidth: 320, margin: '8px auto 16px', display: 'block' }}
        />
        <h1 style={{ fontSize: 26 }}>Page not found</h1>
        <p className="sub" style={{ marginBottom: 24 }}>
          The page you are looking for does not exist or has been moved.
        </p>
        <button type="button" className="btn" onClick={handleGoBack}>
          {user ? 'Back to Home →' : 'Go to Login →'}
        </button>
      </div>
    </div>
  )
}
