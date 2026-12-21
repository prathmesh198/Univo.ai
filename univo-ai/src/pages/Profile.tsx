import { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import Icon from '../components/Icon'
import Avatar from '../components/Avatar'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'

/**
 * User Profile page allowing the authenticated user to view and edit
 * their display name, role title, location, bio, and skills.
 */
export default function Profile() {
  const { user, refreshUser } = useAuth()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user?.name || '')
  const [roleTitle, setRoleTitle] = useState(user?.role_title || 'Team Member')
  const [location, setLocation] = useState(user?.location || 'Remote')
  const [bio, setBio] = useState(user?.bio || '')
  const [skillsText, setSkillsText] = useState((user?.skills || []).join(', '))
  const [savedMsg, setSavedMsg] = useState('')
  const [stats, setStats] = useState({ projects: 0, tasksDone: 0, teams: 0 })

  /** Load live user metrics for the profile cards. */
  async function loadProfileMetrics(): Promise<void> {
    try {
      const dash = await apiRequest<{ stats: any }>('/api/dashboard')
      setStats({
        projects: dash.stats.active_projects,
        tasksDone: dash.stats.completed_tasks,
        teams: dash.stats.total_teams,
      })
    } catch {
      // Ignore if empty
    }
  }

  /** Save updated profile fields to /api/profile and refresh AuthContext. */
  async function handleSaveProfile(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    await apiRequest('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({
        name,
        role_title: roleTitle,
        location,
        bio,
        skills: skillsText,
      }),
    })
    await refreshUser()
    setEditing(false)
    setSavedMsg('Profile saved successfully.')
  }

  useEffect(() => {
    setName(user?.name || '')
    setRoleTitle(user?.role_title || 'Team Member')
    setLocation(user?.location || 'Remote')
    setBio(user?.bio || '')
    setSkillsText((user?.skills || []).join(', '))
    loadProfileMetrics()
  }, [user])

  return (
    <Layout>
      <div className="pad">
        {savedMsg && <div className="banner">{savedMsg}</div>}

        <div className="card dark-banner row" style={{ gap: 28, padding: '36px', position: 'relative', alignItems: 'flex-start' }}>
          <Avatar name={user?.name || 'User'} cls="xl" />
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 30 }}>{user?.name}</h1>
            <div style={{ fontSize: 16, margin: '4px 0 12px' }}>{user?.role_title || 'Team Member'}</div>
            <div className="mut row" style={{ fontSize: 13, gap: 20 }}>
              <span>{user?.email}</span>
              <span>{user?.location || 'Remote'}</span>
            </div>
            <p className="mut" style={{ maxWidth: 520, lineHeight: 1.55, marginTop: 12 }}>
              {user?.bio || 'Collaborating on UNIVO.AI projects, folders, and real-time team workflows.'}
            </p>
          </div>
          <button type="button" className="btn o sm" onClick={() => setEditing(!editing)}>
            {editing ? 'Cancel' : '✎ Edit Profile'}
          </button>
        </div>

        {editing && (
          <form className="card" style={{ marginTop: 16 }} onSubmit={handleSaveProfile}>
            <h2>Edit Profile</h2>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginTop: 12 }}>
              <div className="field" style={{ margin: 0 }}>
                <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <input placeholder="Role title" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <input placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <input placeholder="Bio" value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>
            <div className="field">
              <input placeholder="Skills (comma-separated)" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />
            </div>
            <button className="btn sm">Save Changes</button>
          </form>
        )}

        <div className="grid g4" style={{ marginTop: 16 }}>
          <div className="card"><Icon n="folder" /><div className="mut" style={{ marginTop: 10 }}>Active Projects</div><b style={{ fontSize: 28 }}>{stats.projects}</b></div>
          <div className="card"><Icon n="check" /><div className="mut" style={{ marginTop: 10 }}>Completed Tasks</div><b style={{ fontSize: 28 }}>{stats.tasksDone}</b></div>
          <div className="card"><Icon n="users" /><div className="mut" style={{ marginTop: 10 }}>Teams Joined</div><b style={{ fontSize: 28 }}>{stats.teams}</b></div>
          <div className="card"><Icon n="spark" /><div className="mut" style={{ marginTop: 10 }}>User ID</div><b style={{ fontSize: 28 }}>#{user?.id}</b></div>
        </div>

        <div className="card" style={{ marginTop: 16 }}>
          <h2>Skills &amp; Expertise</h2>
          <div style={{ marginTop: 12 }}>
            {(user?.skills || ['Collaboration']).map((skill) => (
              <span className="tag" key={skill}>{skill}</span>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  )
}
