/**
 * Socket.IO client helper for UNIVO.AI.
 * Manages real-time connections for team chat, typing indicators, live notifications,
 * and file upload progress updates.
 */

import { io, type Socket } from 'socket.io-client'

let socketInstance: Socket | null = null
const DEFAULT_PROD_SOCKET = 'https://univo-ai-backend.onrender.com'
const envSocketUrl = (import.meta as any).env?.VITE_SOCKET_URL ?? (import.meta as any).env?.VITE_API_URL
const SOCKET_URL = (
  envSocketUrl !== undefined ? envSocketUrl : (import.meta as any).env?.PROD ? DEFAULT_PROD_SOCKET : ''
).replace(/\/$/, '')

/** Return or create the shared Socket.IO client instance. */
export function getSocket(): Socket {
  if (!socketInstance) {
    const options = {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
    }
    socketInstance = SOCKET_URL ? io(SOCKET_URL, options) : io(options)
  }
  return socketInstance
}

/** Join a Socket.IO room such as 'project_1', 'team_1', or 'user_1'. */
export function joinSocketRoom(room: string): void {
  const socket = getSocket()
  socket.emit('join_room', { room })
}

/** Leave a Socket.IO room when switching views or unmounting. */
export function leaveSocketRoom(room: string): void {
  const socket = getSocket()
  socket.emit('leave_room', { room })
}

/** Emit a typing status indicator to other members in the chat room. */
export function emitTypingStatus(room: string, userName: string, isTyping: boolean): void {
  const socket = getSocket()
  socket.emit('typing', { room, user_name: userName, is_typing: isTyping })
}
