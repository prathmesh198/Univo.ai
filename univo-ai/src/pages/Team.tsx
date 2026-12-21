import { useEffect, useRef, useState } from 'react'
import Layout from '../components/Layout'
import Icon from '../components/Icon'
import Avatar from '../components/Avatar'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { emitTypingStatus, getSocket, joinSocketRoom, leaveSocketRoom } from '../lib/socket'

interface TeamItem {
  id: number
  team_name: string
  leader_id: number
  is_leader: boolean
  members: Array<{ user_id: number; name: string; email: string; role: string }>
}

interface ChatMsg {
  id: number
  room_id: string
  sender_id: number
  sender_name: string
  message: string
  created_at: string
}

const SENDER_COLORS = ['#0d0f12', '#2d333b', '#4b5563', '#1f2937']

/** Pick a consistent monochrome slate/ink tone for an incoming teammate's name. */
function getSenderColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length]
}

/** Format a message ISO date into a WhatsApp-style day divider label (Today, Yesterday, or date). */
function formatChatDate(iso: string): string {
  const date = new Date(iso)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

/**
 * Team management and real-time Socket.IO chat page.
 * Allows creating teams, inviting members, and chatting live with typing indicators.
 */
export default function Team() {
  const { user } = useAuth()
  const [teams, setTeams] = useState<TeamItem[]>([])
  const [activeTeamId, setActiveTeamId] = useState<number | null>(null)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [draft, setDraft] = useState('')
  const [typingUser, setTypingUser] = useState('')
  const [newTeamName, setNewTeamName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [statusMsg, setStatusMsg] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  /** Load all teams that the current user belongs to or leads. */
  async function loadTeams(): Promise<void> {
    const list = await apiRequest<TeamItem[]>('/api/teams')
    setTeams(list)
    if (list.length > 0 && !activeTeamId) {
      setActiveTeamId(list[0].id)
    }
  }

  /** Fetch persisted chat messages for a team room. */
  async function loadMessages(roomId: string): Promise<void> {
    const list = await apiRequest<ChatMsg[]>(`/api/chat/${roomId}/messages`)
    setMessages(list)
  }

  /** Create a new team and switch to its chat room. */
  async function handleCreateTeam(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!newTeamName.trim()) return
    const res = await apiRequest<{ team_id: number }>('/api/teams', {
      method: 'POST',
      body: JSON.stringify({ team_name: newTeamName.trim() }),
    })
    setNewTeamName('')
    setStatusMsg('Team created.')
    await loadTeams()
    setActiveTeamId(res.team_id)
  }

  /** Invite a registered member to the active team by email. */
  async function handleInviteMember(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!activeTeamId || !inviteEmail.trim()) return
    try {
      await apiRequest(`/api/teams/${activeTeamId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail.trim(), role: 'Member' }),
      })
      setInviteEmail('')
      setStatusMsg('Teammate added!')
      await loadTeams()
    } catch (err: any) {
      setStatusMsg(err.message)
    }
  }

  /** Exit the currently selected team after user confirmation. */
  async function handleExitTeam(): Promise<void> {
    if (!activeTeamId || !activeTeam) return
    if (!window.confirm(`Are you sure you want to exit team "${activeTeam.team_name}"?`)) return
    try {
      const res = await apiRequest<{ message: string }>(`/api/teams/${activeTeamId}/exit`, {
        method: 'POST',
      })
      setStatusMsg(res.message)
      setMessages([])
      const updated = await apiRequest<TeamItem[]>('/api/teams')
      setTeams(updated)
      setActiveTeamId(updated.length > 0 ? updated[0].id : null)
    } catch (err: any) {
      setStatusMsg(err.message)
    }
  }

  /** Send a chat message via REST + Socket.IO real-time broadcast. */
  async function handleSendMessage(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!activeTeamId || !draft.trim()) return
    const roomId = `team_${activeTeamId}`
    const text = draft.trim()
    setDraft('')
    emitTypingStatus(roomId, user?.name || 'Member', false)
    await apiRequest('/api/chat/messages', {
      method: 'POST',
      body: JSON.stringify({ room_id: roomId, message: text }),
    })
  }

  useEffect(() => {
    loadTeams()
  }, [])

  useEffect(() => {
    if (!activeTeamId) return
    const roomId = `team_${activeTeamId}`
    loadMessages(roomId)
    joinSocketRoom(roomId)

    const socket = getSocket()
    const onNewMessage = (msg: ChatMsg) => {
      if (msg.room_id === roomId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
      }
    }
    const onTyping = (data: { room: string; user_name: string; is_typing: boolean }) => {
      if (data.room === roomId) {
        setTypingUser(data.is_typing ? data.user_name : '')
      }
    }

    socket.on('new_message', onNewMessage)
    socket.on('user_typing', onTyping)

    return () => {
      socket.off('new_message', onNewMessage)
      socket.off('user_typing', onTyping)
      leaveSocketRoom(roomId)
    }
  }, [activeTeamId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const activeTeam = teams.find((t) => t.id === activeTeamId)

  return (
    <Layout dark bare>
      <div className="chat">
        <div className="conv">
          <div style={{ padding: '0 10px' }}>
            <h2 style={{ fontSize: 22 }}>Team Chat</h2>
            <span className="mut" style={{ fontSize: 12 }}>Real-time Socket.IO collaboration</span>
          </div>

          <form onSubmit={handleCreateTeam} style={{ padding: '12px 8px' }}>
            <div className="row" style={{ gap: 8 }}>
              <input
                placeholder="New team name..."
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                style={{ flex: 1, border: '1px solid var(--line)', borderRadius: 10, padding: '8px 12px' }}
              />
              <button className="btn sm">Create</button>
            </div>
          </form>

          {teams.length === 0 ? (
            <p className="mut" style={{ padding: 14 }}>Create a team above to start chatting.</p>
          ) : (
            teams.map((team) => (
              <div
                key={team.id}
                onClick={() => setActiveTeamId(team.id)}
                className={`ci ${team.id === activeTeamId ? 'on' : ''}`}
              >
                <Avatar name={team.team_name} cls="lg" />
                <div style={{ flex: 1 }}>
                  <div className="row sp">
                    <b>{team.team_name}</b>
                    {team.leader_id === user?.id && <span className="chip ok">Leader</span>}
                  </div>
                  <p>{team.members.length} member(s)</p>
                </div>
              </div>
            ))
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', background: '#fcfcfc', maxHeight: '100vh' }}>
          <div className="row sp" style={{ padding: '16px 26px', borderBottom: '1px solid var(--line)', background: '#fff', flexWrap: 'wrap' }}>
            <div className="row">
              <Avatar name={activeTeam?.team_name || 'Team'} cls="lg" />
              <div>
                <div className="row">
                  <b style={{ fontSize: 16 }}>{activeTeam?.team_name || 'Select a team'}</b>
                  {activeTeam && activeTeam.leader_id === user?.id && (
                    <span className="chip ok">Team Leader (You)</span>
                  )}
                </div>
                <div className="mut" style={{ fontSize: 12 }}>
                  {activeTeam
                    ? activeTeam.members.map((m) => `${m.name} (${m.role})`).join(', ')
                    : 'Socket.IO live room'}
                </div>
              </div>
            </div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {activeTeam && activeTeam.leader_id === user?.id && (
                <form className="row" onSubmit={handleInviteMember} style={{ gap: 8 }}>
                  <input
                    type="email"
                    placeholder="Invite member email..."
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '7px 12px' }}
                  />
                  <button className="btn sm">Add</button>
                </form>
              )}
              {activeTeam && (
                <button type="button" className="btn o sm" onClick={handleExitTeam}>
                  Exit Team
                </button>
              )}
            </div>
          </div>

          {statusMsg && <div className="banner" style={{ margin: '10px 24px 0' }}>{statusMsg}</div>}

          <div className="msgs">
            {messages.length === 0 ? (
              <p className="mut" style={{ textAlign: 'center', marginTop: 40 }}>
                No messages yet. Say hello to your team!
              </p>
            ) : (
              messages.map((m, idx) => {
                const isMe = m.sender_id === user?.id
                const dayLabel = formatChatDate(m.created_at)
                const prevDayLabel = idx > 0 ? formatChatDate(messages[idx - 1].created_at) : null
                return (
                  <div key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {dayLabel !== prevDayLabel && <span className="day-pill">{dayLabel}</span>}
                    <div className={`m ${isMe ? 'me' : ''}`}>
                      <Avatar name={m.sender_name} />
                      <div className="bubble">
                        <span
                          className="m-name"
                          style={{ color: isMe ? '#d1d5db' : getSenderColor(m.sender_name) }}
                        >
                          {isMe ? `${m.sender_name} (You)` : m.sender_name}
                        </span>
                        <div className="m-text">{m.message}</div>
                        <div className="m-meta">
                          <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          {isMe && <span className="m-ticks">✓✓</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
            {typingUser && <div className="day-pill" style={{ alignSelf: 'flex-start' }}>{typingUser} is typing...</div>}
            <div ref={messagesEndRef} />
          </div>

          <div className="compose-bar">
            <form className="compose" onSubmit={handleSendMessage}>
              <div className="in">
                <Icon n="chat" />
                <input
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value)
                    if (activeTeamId) {
                      emitTypingStatus(`team_${activeTeamId}`, user?.name || 'Member', e.target.value.length > 0)
                    }
                  }}
                  placeholder={activeTeam ? `Message #${activeTeam.team_name}...` : 'Select or create a team first...'}
                  disabled={!activeTeam}
                />
              </div>
              <button className="round" disabled={!activeTeam}>
                <Icon n="send" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </Layout>
  )
}
