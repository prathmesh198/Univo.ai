import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import Icon from './Icon'
import Logo from './Logo'
import Avatar from './Avatar'
import { useAuth } from '../context/AuthContext'

const nav = [
  ['home', 'Home', 'home'],
  ['projects', 'Projects', 'folder'],
  ['tasks', 'Tasks', 'check'],
  ['team', 'Team', 'users'],
  ['knowledge', 'Knowledge', 'book'],
  ['ai', 'AI Assistant', 'spark'],
  ['profile', 'Profile', 'user'],
  ['settings', 'Settings', 'gear'],
  ['workspace', 'Workspace', 'folder'],
]

/**
 * Shared application shell with sidebar navigation, search bar,
 * live Socket.IO notification bell popover, and user avatar.
 */
export default function Layout({
  children,
  dark = false,
  bare = false,
}: {
  children: ReactNode
  dark?: boolean
  bare?: boolean
}) {
  const { user, notifications, markAllNotificationsRead, logout } = useAuth()
  const [showNotif, setShowNotif] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const navigate = useNavigate()

  const unreadCount = notifications.filter((n) => !n.is_read).length

  /** Toggle the live notifications popover and mark items read when opened. */
  async function handleToggleNotif(): Promise<void> {
    const next = !showNotif
    setShowNotif(next)
    if (next && unreadCount > 0) {
      await markAllNotificationsRead().catch(() => {})
    }
  }

  /** Navigate to Workspace with a search filter when the user presses Enter. */
  function handleSearchSubmit(e: React.FormEvent): void {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/workspace?q=${encodeURIComponent(searchQuery.trim())}`)
    }
  }

  /** Sign out the user and redirect to the login page. */
  function handleLogout(): void {
    logout()
    navigate('/login')
  }

  return (
    <div className="app">
      <aside className={`side ${dark ? 'dark' : ''}`}>
        <Logo />
        <nav className="nav">
          {nav.map(([to, label, icon]) => (
            <NavLink key={to} to={'/' + to} className={({ isActive }) => (isActive ? 'on' : '')}>
              <Icon n={icon} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          {dark ? (
            <>
              <Icon n="users" />
              <div style={{ marginTop: 6 }}>
                Work better
                <br />
                together.
              </div>
            </>
          ) : (
            <>
              <b>Smarter Together.</b>
              <br />
              Build. Collaborate. Grow.
            </>
          )}
          <small>UNIVO.AI</small>
          <button
            type="button"
            onClick={handleLogout}
            className="mut"
            style={{ marginTop: 10, fontSize: 12, textDecoration: 'underline' }}
          >
            Sign out
          </button>
        </div>
      </aside>
      {bare ? (
        children
      ) : (
        <main className="main">
          <div className="top">
            <form className="search" onSubmit={handleSearchSubmit}>
              <Icon n="search" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search workspace files or press Enter..."
              />
              <span className="kbd">⌘K</span>
            </form>
            <button type="button" className="bell" onClick={handleToggleNotif} aria-label="Notifications">
              <Icon n="bell" />
              {unreadCount > 0 && <b>{unreadCount}</b>}
            </button>
            <div onClick={() => navigate('/profile')} style={{ cursor: 'pointer' }}>
              <Avatar name={user?.name || 'User'} />
            </div>
            {showNotif && (
              <div className="notif-pop">
                <div className="row sp" style={{ marginBottom: 10 }}>
                  <b>Notifications</b>
                  <button type="button" className="mut" style={{ fontSize: 12 }} onClick={() => setShowNotif(false)}>
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="mut" style={{ fontSize: 13 }}>No notifications yet.</p>
                ) : (
                  <div className="list">
                    {notifications.slice(0, 8).map((n) => (
                      <div key={n.id} style={{ padding: '10px 0', display: 'block' }}>
                        <b style={{ fontSize: 13 }}>{n.title}</b>
                        <div className="mut" style={{ fontSize: 12, marginTop: 3 }}>{n.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          {children}
        </main>
      )}
    </div>
  )
}
