/**
 * React authentication and real-time notification context for UNIVO.AI.
 * Loads the logged-in user on startup and subscribes to their personal Socket.IO notification room.
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiRequest, getToken, setToken, type UserSession } from '../lib/api'
import { getSocket, joinSocketRoom } from '../lib/socket'

export interface NotificationItem {
  id: number
  title: string
  message: string
  is_read: boolean
  created_at?: string
}

interface AuthContextValue {
  user: UserSession | null
  loading: boolean
  notifications: NotificationItem[]
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
  markAllNotificationsRead: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** Provide current user session and live Socket.IO notifications to the entire React app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])

  /** Fetch the active user profile and notifications if a JWT token is stored. */
  async function refreshUser(): Promise<void> {
    const token = getToken()
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const me = await apiRequest<UserSession>('/api/auth/me')
      setUser(me)
      const list = await apiRequest<NotificationItem[]>('/api/notifications')
      setNotifications(list)
    } catch {
      setToken(null)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  /** Sign in an existing user and store their JWT access token. */
  async function login(email: string, password: string): Promise<void> {
    const res = await apiRequest<UserSession & { access_token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    setToken(res.access_token)
    setUser(res)
    const list = await apiRequest<NotificationItem[]>('/api/notifications').catch(() => [])
    setNotifications(list)
  }

  /** Register a new user account and automatically sign them in. */
  async function register(name: string, email: string, password: string): Promise<void> {
    const res = await apiRequest<UserSession & { access_token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    })
    setToken(res.access_token)
    setUser(res)
    setNotifications([])
  }

  /** Clear the saved token and reset session state. */
  function logout(): void {
    setToken(null)
    setUser(null)
    setNotifications([])
  }

  /** Mark all notifications as read on the backend and in local state. */
  async function markAllNotificationsRead(): Promise<void> {
    await apiRequest('/api/notifications/read', { method: 'POST' })
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  useEffect(() => {
    refreshUser()
  }, [])

  useEffect(() => {
    if (!user) return
    const socket = getSocket()
    joinSocketRoom(`user_${user.id}`)

    const handleNotification = (item: NotificationItem) => {
      setNotifications((prev) => [item, ...prev])
    }
    socket.on('notification', handleNotification)
    return () => {
      socket.off('notification', handleNotification)
    }
  }, [user?.id])

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        notifications,
        login,
        register,
        logout,
        refreshUser,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

/** Hook for reading authentication state and actions inside components. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
