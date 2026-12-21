import { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import Icon from '../components/Icon'
import { apiRequest } from '../lib/api'

interface TaskRow {
  id: number
  project_id: number
  title: string
  due_label: string
  is_completed: boolean
  assigned_name: string
}

interface ProjectOption {
  id: number
  name: string
}

/**
 * Tasks page for creating, filtering, and completing project tasks.
 */
export default function Tasks() {
  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [tasks, setTasks] = useState<TaskRow[]>([])
  const [projectId, setProjectId] = useState<number | ''>('')
  const [title, setTitle] = useState('')
  const [dueLabel, setDueLabel] = useState('Today')
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all')

  /** Load user projects and task list from the backend. */
  async function loadData(): Promise<void> {
    const [pList, tList] = await Promise.all([
      apiRequest<ProjectOption[]>('/api/projects'),
      apiRequest<TaskRow[]>('/api/tasks'),
    ])
    setProjects(pList)
    setTasks(tList)
    if (pList.length > 0 && !projectId) {
      setProjectId(pList[0].id)
    }
  }

  /** Create a new task inside the chosen project. */
  async function handleCreateTask(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!projectId || !title.trim()) return
    await apiRequest('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        project_id: Number(projectId),
        title: title.trim(),
        due_label: dueLabel.trim() || 'Today',
      }),
    })
    setTitle('')
    await loadData()
  }

  /** Toggle completion status of a task. */
  async function handleToggle(task: TaskRow): Promise<void> {
    await apiRequest(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_completed: !task.is_completed }),
    })
    await loadData()
  }

  useEffect(() => {
    loadData()
  }, [])

  const visibleTasks = tasks.filter((t) => {
    if (filter === 'open') return !t.is_completed
    if (filter === 'done') return t.is_completed
    return true
  })

  return (
    <Layout>
      <div className="pad">
        <h1>Tasks</h1>
        <p className="sub">Track action items across your team projects.</p>

        <form className="card row" style={{ marginTop: 18, flexWrap: 'wrap' }} onSubmit={handleCreateTask}>
          <select
            value={projectId}
            onChange={(e) => setProjectId(Number(e.target.value))}
            style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '11px 14px', background: '#fff' }}
          >
            <option value="">Select project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <input
            placeholder="New task title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ flex: 1, minWidth: 200, border: '1px solid var(--line)', borderRadius: 12, padding: '11px 14px', background: '#fff' }}
          />
          <input
            placeholder="Due (e.g. Today)"
            value={dueLabel}
            onChange={(e) => setDueLabel(e.target.value)}
            style={{ width: 140, border: '1px solid var(--line)', borderRadius: 12, padding: '11px 14px', background: '#fff' }}
          />
          <button className="btn sm" disabled={!projectId}>
            <Icon n="plus" /> Add Task
          </button>
        </form>

        <div className="row" style={{ margin: '16px 0' }}>
          {(['all', 'open', 'done'] as const).map((tab) => (
            <button
              type="button"
              key={tab}
              onClick={() => setFilter(tab)}
              className={`pill ${filter === tab ? 'active' : ''}`}
            >
              {tab.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="card">
          {visibleTasks.length === 0 ? (
            <p className="mut">No tasks matching this view.</p>
          ) : (
            <div className="list">
              {visibleTasks.map((t) => (
                <div key={t.id}>
                  <input
                    type="checkbox"
                    checked={t.is_completed}
                    onChange={() => handleToggle(t)}
                  />
                  <div style={{ flex: 1, textDecoration: t.is_completed ? 'line-through' : 'none' }}>
                    <b>{t.title}</b>
                    <div className="mut" style={{ fontSize: 12 }}>Assigned: {t.assigned_name}</div>
                  </div>
                  <span className="chip">{t.due_label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}
