import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Login from './pages/Login'
import Home from './pages/Home'
import Projects from './pages/Projects'
import Tasks from './pages/Tasks'
import AiAssistant from './pages/AiAssistant'
import Team from './pages/Team'
import Profile from './pages/Profile'
import Workspace from './pages/Workspace'
import Knowledge from './pages/Knowledge'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'

/** Route guard that redirects unauthenticated visitors to /login. */
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return <div className="pad" style={{ padding: 40 }}>Loading workspace...</div>
  }
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

/** Main application router for all UNIVO.AI pages. */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/home" element={<RequireAuth><Home /></RequireAuth>} />
      <Route path="/projects" element={<RequireAuth><Projects /></RequireAuth>} />
      <Route path="/tasks" element={<RequireAuth><Tasks /></RequireAuth>} />
      <Route path="/team" element={<RequireAuth><Team /></RequireAuth>} />
      <Route path="/knowledge" element={<RequireAuth><Knowledge /></RequireAuth>} />
      <Route path="/ai" element={<RequireAuth><AiAssistant /></RequireAuth>} />
      <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
      <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
      <Route path="/workspace" element={<RequireAuth><Workspace /></RequireAuth>} />
      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
