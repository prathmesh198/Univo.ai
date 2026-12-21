import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Icon from '../components/Icon'
import Avatar from '../components/Avatar'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'

interface DashboardData {
  stats: {
    total_teams: number
    completed_tasks: number
    active_projects: number
    productivity: string
  }
  projects: Array<{ id: number; name: string; description: string; progress: number; due_date: string; status: string }>
  tasks: Array<{ id: number; title: string; due_label: string; is_completed: boolean }>
  activities: Array<{ id: number; user_name: string; action: string; details: string; created_at: string }>
}

const quickActions = [
  ['folder', 'Create Project', 'Start a new project', '/projects'],
  ['check', 'New Task', 'Manage project tasks', '/tasks'],
  ['users', 'Team & Chat', 'Collaborate in real time', '/team'],
  ['up', 'Upload Files', 'Manage files & ZIP versions', '/workspace'],
]

/**
 * Home dashboard displaying live user metrics, active projects,
 * interactive upcoming tasks, and recent team activity.
 */
export default function Home() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<DashboardData | null>(null)

  /** Load live dashboard metrics, projects, tasks, and activity feed from backend. */
  async function loadDashboard(): Promise<void> {
    try {
      const res = await apiRequest<DashboardData>('/api/dashboard')
      setData(res)
    } catch {
      // Keep UI graceful if no projects exist yet
    }
  }

  /** Toggle task completion state directly from the dashboard checklist. */
  async function toggleTask(taskId: number, current: boolean): Promise<void> {
    await apiRequest(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_completed: !current }),
    })
    await loadDashboard()
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const statsList = [
    ['users', String(data?.stats.total_teams ?? 0), 'Total Teams'],
    ['check', String(data?.stats.completed_tasks ?? 0), 'Completed Tasks'],
    ['folder', String(data?.stats.active_projects ?? 0), 'Active Projects'],
    ['trend', data?.stats.productivity ?? '100%', 'Task Productivity'],
  ]

  return (
    <Layout>
      <div className="pad">
        <h1 style={{ fontSize: 40, marginTop: 14 }}>Welcome back, {user?.name?.split(' ')[0] || 'Alex'}!</h1>
        <p style={{ fontSize: 16, margin: '8px 0 22px' }} className="mut">
          Let&apos;s make today productive and collaborate with your team.
        </p>

        <div className="grid" style={{ gridTemplateColumns: 'repeat(4, max-content)' }}>
          {statsList.map((s) => (
            <div className="stat" key={s[2]}>
              <div className="ic" style={{ background: 'none' }}>
                <Icon n={s[0]} />
              </div>
              <div>
                <b>{s[1]}</b>
                <span>{s[2]}</span>
              </div>
            </div>
          ))}
        </div>

        <h2 style={{ margin: '26px 0 12px', fontSize: 20 }}>Quick Actions</h2>
        <div className="grid g4">
          {quickActions.map((a) => (
            <button
              type="button"
              onClick={() => navigate(a[3])}
              className="card row"
              style={{ padding: 18, textAlign: 'left' }}
              key={a[1]}
            >
              <div className="ic">
                <Icon n={a[0]} />
              </div>
              <div style={{ flex: 1 }}>
                <b>{a[1]}</b>
                <div className="mut" style={{ fontSize: 12 }}>
                  {a[2]}
                </div>
              </div>
              <div className="ic" style={{ width: 34, height: 34 }}>
                →
              </div>
            </button>
          ))}
        </div>

        <div className="two" style={{ marginTop: 18, gridTemplateColumns: '1fr 380px' }}>
          <div className="grid">
            <div className="card">
              <div className="row sp">
                <h2>My Projects</h2>
                <button type="button" className="mut" style={{ fontSize: 12 }} onClick={() => navigate('/projects')}>
                  View all →
                </button>
              </div>
              {!data?.projects?.length ? (
                <p className="mut" style={{ marginTop: 14 }}>
                  No projects yet. Click &quot;Create Project&quot; above to start collaborating.
                </p>
              ) : (
                <div className="list">
                  {data.projects.map((p) => (
                    <div key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/projects')}>
                      <div className="ic">
                        <Icon n="folder" />
                      </div>
                      <div style={{ flex: 1 }}>
                        <b>{p.name}</b>
                        <div className="mut" style={{ fontSize: 12 }}>
                          {p.description || 'Collaborative workspace'}
                        </div>
                      </div>
                      <div className="bar">
                        <i style={{ width: `${p.progress}%` }} />
                      </div>
                      <span className="chip" style={{ background: '#fff', border: '1px solid var(--line)' }}>
                        {p.progress}%
                      </span>
                      <span className="mut" style={{ fontSize: 12, width: 80 }}>
                        {p.due_date || 'TBD'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card row sp">
              <h2>Workspace Collaboration</h2>
              <div className="row" style={{ gap: 28 }}>
                <div>
                  <b style={{ fontSize: 20 }}>{data?.stats.active_projects ?? 0}</b>
                  <div className="mut">Projects</div>
                </div>
                <div>
                  <b style={{ fontSize: 20 }}>{data?.stats.completed_tasks ?? 0}</b>
                  <div className="mut">Done Tasks</div>
                </div>
                <div>
                  <b style={{ fontSize: 20 }}>{data?.stats.productivity ?? '100%'}</b>
                  <div className="mut">Completion</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid" style={{ alignContent: 'start' }}>
            <div className="card">
              <div className="row sp">
                <h2>Upcoming Tasks</h2>
                <button type="button" className="mut" style={{ fontSize: 12 }} onClick={() => navigate('/tasks')}>
                  View all →
                </button>
              </div>
              {!data?.tasks?.length ? (
                <p className="mut" style={{ marginTop: 12 }}>No tasks yet.</p>
              ) : (
                <div className="list">
                  {data.tasks.map((t) => (
                    <div key={t.id} style={{ padding: '11px 0' }}>
                      <input
                        type="checkbox"
                        checked={t.is_completed}
                        onChange={() => toggleTask(t.id, t.is_completed)}
                      />
                      <span style={{ flex: 1, textDecoration: t.is_completed ? 'line-through' : 'none' }}>
                        {t.title}
                      </span>
                      <span className="chip">{t.due_label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="row sp">
                <h2>Team Activity</h2>
                <button type="button" className="mut" style={{ fontSize: 12 }} onClick={() => navigate('/knowledge')}>
                  View all →
                </button>
              </div>
              {!data?.activities?.length ? (
                <p className="mut" style={{ marginTop: 12 }}>Recent actions will appear here.</p>
              ) : (
                <div className="list">
                  {data.activities.map((a) => (
                    <div key={a.id}>
                      <Avatar name={a.user_name} />
                      <span style={{ flex: 1 }}>
                        <b>{a.user_name}</b> {a.action.toLowerCase()} {a.details ? `— ${a.details}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}
