import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Icon from '../components/Icon'
import Avatar from '../components/Avatar'
import { apiRequest } from '../lib/api'

interface ProjectSummary {
  id: number
  name: string
  description: string
  leader_id: number
  leader_name: string
  is_leader: boolean
  status: string
  progress: number
  due_date: string
  member_count: number
  folder_count: number
  file_count: number
}

interface FolderItem {
  id: number
  name: string
  path: string
  item_count: number
  my_permissions: Record<string, boolean>
  member_permissions: Array<{
    user_id: number
    user_name: string
    can_view: boolean
    can_upload: boolean
    can_edit: boolean
    can_delete: boolean
    can_create_folder: boolean
  }>
}

interface ChangeRequestItem {
  id: number
  title: string
  description: string
  branch_name: string
  diff_summary: string
  status: string
  submitted_by_name: string
  reviewed_by_name?: string
  review_note: string
  created_at: string
}

/**
 * Projects management page: create projects, manage members,
 * assign folder-level RBAC permissions (Leader only), and review change requests.
 */
export default function Projects() {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [teams, setTeams] = useState<Array<{ id: number; team_name: string }>>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detail, setDetail] = useState<any>(null)
  const [folders, setFolders] = useState<FolderItem[]>([])
  const [changes, setChanges] = useState<ChangeRequestItem[]>([])
  const [feedback, setFeedback] = useState('')

  // Form states
  const [showNewProject, setShowNewProject] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newDue, setNewDue] = useState('May 30, 2026')
  const [newTeamId, setNewTeamId] = useState<number | ''>('')

  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState('Developer')
  const [newFolderName, setNewFolderName] = useState('')

  // Permission editor state (stores per-teammate flags for the currently selected folder)
  const [permFolderId, setPermFolderId] = useState<number | ''>('')
  const [permDrafts, setPermDrafts] = useState<
    Record<
      number,
      {
        can_view: boolean
        can_upload: boolean
        can_edit: boolean
        can_delete: boolean
        can_create_folder: boolean
      }
    >
  >({})

  // Change request form state
  const [crTitle, setCrTitle] = useState('')
  const [crBranch, setCrBranch] = useState('feature/folder-update')
  const [crDiff, setCrDiff] = useState('')
  const [crDesc, setCrDesc] = useState('')

  /** Fetch all projects and teams the current user participates in. */
  async function loadProjects(): Promise<void> {
    const [list, teamList] = await Promise.all([
      apiRequest<ProjectSummary[]>('/api/projects'),
      apiRequest<Array<{ id: number; team_name: string }>>('/api/teams').catch(() => []),
    ])
    setProjects(list)
    setTeams(teamList)
    if (list.length > 0 && !selectedId) {
      setSelectedId(list[0].id)
    }
  }

  /** Load details, folders, and change requests for the selected project. */
  async function loadSelectedProject(projectId: number): Promise<void> {
    const [d, f, c] = await Promise.all([
      apiRequest(`/api/projects/${projectId}`),
      apiRequest<FolderItem[]>(`/api/projects/${projectId}/folders`),
      apiRequest<ChangeRequestItem[]>(`/api/projects/${projectId}/change-requests`),
    ])
    setDetail(d)
    setFolders(f)
    setChanges(c)
    if (f.length > 0 && !permFolderId) {
      setPermFolderId(f[0].id)
    }
  }

  /** Create a new project with default starter folders (frontend, backend, database, docs). */
  async function handleCreateProject(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!newName.trim()) return
    try {
      const created = await apiRequest<{ id: number }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          description: newDesc,
          due_date: newDue,
          team_id: newTeamId || null,
        }),
      })
      setNewName('')
      setNewDesc('')
      setNewTeamId('')
      setShowNewProject(false)
      setFeedback('Project created with you as Team Leader.')
      await loadProjects()
      setSelectedId(created.id)
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  /** Add a member to the selected project by registered email address. */
  async function handleAddMember(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!selectedId || !memberEmail.trim()) return
    try {
      await apiRequest(`/api/projects/${selectedId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: memberEmail.trim(), role: memberRole }),
      })
      setMemberEmail('')
      setFeedback('Member added to project.')
      await loadSelectedProject(selectedId)
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  /** Create a new top-level folder inside the active project (Team Leader only). */
  async function handleCreateFolder(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!selectedId || !newFolderName.trim()) return
    try {
      await apiRequest('/api/folders', {
        method: 'POST',
        body: JSON.stringify({ project_id: selectedId, name: newFolderName.trim() }),
      })
      setNewFolderName('')
      setFeedback('Folder created.')
      await loadSelectedProject(selectedId)
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  /** Save folder-level RBAC permissions for a specific teammate on the selected folder. */
  async function handleSaveTeammatePermission(userId: number, userName: string): Promise<void> {
    if (!permFolderId) {
      setFeedback('Select a folder first.')
      return
    }
    const flags = permDrafts[userId] || {
      can_view: true,
      can_upload: false,
      can_edit: false,
      can_delete: false,
      can_create_folder: false,
    }
    try {
      await apiRequest(`/api/folders/${permFolderId}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ user_id: userId, ...flags }),
      })
      setFeedback(`Updated folder permissions for ${userName}.`)
      if (selectedId) await loadSelectedProject(selectedId)
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  /** Update a single permission checkbox for a teammate in local draft state. */
  function toggleTeammateFlag(
    userId: number,
    key: 'can_view' | 'can_upload' | 'can_edit' | 'can_delete' | 'can_create_folder',
    checked: boolean,
  ): void {
    setPermDrafts((prev) => {
      const current = prev[userId] || {
        can_view: false,
        can_upload: false,
        can_edit: false,
        can_delete: false,
        can_create_folder: false,
      }
      return {
        ...prev,
        [userId]: { ...current, [key]: checked },
      }
    })
  }

  /** Submit a change request to the Team Leader for code/file review. */
  async function handleSubmitChangeRequest(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!selectedId || !crTitle.trim()) return
    try {
      await apiRequest('/api/change-requests', {
        method: 'POST',
        body: JSON.stringify({
          project_id: selectedId,
          folder_id: permFolderId || null,
          title: crTitle,
          branch_name: crBranch,
          diff_summary: crDiff,
          description: crDesc,
        }),
      })
      setCrTitle('')
      setCrDiff('')
      setCrDesc('')
      setFeedback('Change request submitted for Team Leader approval.')
      await loadSelectedProject(selectedId)
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  /** Approve or reject a pending change request as the Team Leader. */
  async function handleReviewChange(crId: number, action: 'approve' | 'reject'): Promise<void> {
    try {
      await apiRequest(`/api/change-requests/${crId}/${action}`, {
        method: 'POST',
        body: JSON.stringify({
          review_note: action === 'approve' ? 'Approved & merged into main' : 'Needs updates before merge',
        }),
      })
      setFeedback(`Change request ${action}d.`)
      if (selectedId) await loadSelectedProject(selectedId)
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  /** Exit the currently selected project after user confirmation. */
  async function handleExitProject(): Promise<void> {
    if (!selectedId || !detail) return
    if (!window.confirm(`Are you sure you want to exit project "${detail.name}"?`)) return
    try {
      const res = await apiRequest<{ message: string }>(`/api/projects/${selectedId}/exit`, {
        method: 'POST',
      })
      setFeedback(res.message)
      setDetail(null)
      setFolders([])
      setChanges([])
      const updated = await apiRequest<ProjectSummary[]>('/api/projects')
      setProjects(updated)
      setSelectedId(updated.length > 0 ? updated[0].id : null)
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  useEffect(() => {
    loadProjects()
  }, [])

  useEffect(() => {
    if (selectedId) {
      loadSelectedProject(selectedId)
    }
  }, [selectedId])

  useEffect(() => {
    if (!detail || !permFolderId) return
    const activeFolder = folders.find((f) => f.id === Number(permFolderId))
    const nextDrafts: typeof permDrafts = {}
    const teammates = detail.teammates || []
    for (const tm of teammates) {
      const existing = activeFolder?.member_permissions.find((mp) => mp.user_id === tm.user_id)
      nextDrafts[tm.user_id] = {
        can_view: existing ? existing.can_view : false,
        can_upload: existing ? existing.can_upload : false,
        can_edit: existing ? existing.can_edit : false,
        can_delete: existing ? existing.can_delete : false,
        can_create_folder: existing ? existing.can_create_folder : false,
      }
    }
    setPermDrafts(nextDrafts)
  }, [detail, folders, permFolderId])

  return (
    <Layout>
      <div className="pad">
        <div className="row sp" style={{ marginBottom: 16 }}>
          <div>
            <h1>Projects &amp; Permissions</h1>
            <p className="sub">Team Leader controls folders, member RBAC permissions, and change approvals.</p>
          </div>
          <button type="button" className="btn" onClick={() => setShowNewProject(!showNewProject)}>
            <Icon n="plus" /> New Project
          </button>
        </div>

        {feedback && <div className="banner">{feedback}</div>}

        {showNewProject && (
          <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreateProject}>
            <div className="row sp">
              <h2>Create New Project</h2>
              <span className="chip ok">You will be Team Leader</span>
            </div>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 180px 180px', marginTop: 12 }}>
              <div className="field" style={{ margin: 0 }}>
                <input placeholder="Project name (e.g. UNIVO Core)" value={newName} onChange={(e) => setNewName(e.target.value)} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <input placeholder="Short description" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <select value={newTeamId} onChange={(e) => setNewTeamId(e.target.value ? Number(e.target.value) : '')}>
                  <option value="">No linked team</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>Team: {t.team_name}</option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <input placeholder="Due date" value={newDue} onChange={(e) => setNewDue(e.target.value)} />
              </div>
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn sm">Create Project</button>
              <button type="button" className="btn o sm" onClick={() => setShowNewProject(false)}>Cancel</button>
            </div>
          </form>
        )}

        <div className="row" style={{ flexWrap: 'wrap', marginBottom: 16 }}>
          {projects.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={`pill ${selectedId === p.id ? 'active' : ''}`}
            >
              <Icon n="folder" /> {p.name} ({p.is_leader ? 'Leader' : 'Member'})
            </button>
          ))}
        </div>

        {detail && (
          <div className="two" style={{ gridTemplateColumns: '1.15fr 1fr' }}>
            <div className="grid" style={{ alignContent: 'start' }}>
              <div className="card">
                <div className="row sp">
                  <div>
                    <div className="row">
                      <h2>{detail.name}</h2>
                      {detail.is_leader && <span className="chip ok">Team Leader (You)</span>}
                    </div>
                    <p className="mut" style={{ fontSize: 13 }}>{detail.description || 'Protected main workspace'}</p>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn o sm" onClick={handleExitProject}>
                      Exit Project
                    </button>
                    <button type="button" className="btn sm" onClick={() => navigate(`/workspace?project=${detail.id}`)}>
                      Open Files →
                    </button>
                  </div>
                </div>

                <h3 style={{ marginTop: 18, fontSize: 14 }}>Project Folders</h3>
                <div className="folders" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                  {folders.map((f) => (
                    <div className="card" style={{ padding: 14 }} key={f.id}>
                      <div className="row sp">
                        <b>/{f.name}</b>
                        <span className="chip">{f.item_count} files</span>
                      </div>
                      <div className="mut" style={{ fontSize: 11, marginTop: 6 }}>
                        Your access:{' '}
                        {Object.entries(f.my_permissions)
                          .filter(([, allowed]) => allowed)
                          .map(([k]) => k.replace('can_', ''))
                          .join(', ') || 'none'}
                      </div>
                      {f.member_permissions.length > 0 && (
                        <div style={{ marginTop: 8, fontSize: 11 }}>
                          {f.member_permissions.map((mp) => (
                            <div key={mp.user_id} className="mut">
                              • {mp.user_name}: {mp.can_view ? 'view ' : ''}
                              {mp.can_upload ? 'upload ' : ''}
                              {mp.can_edit ? 'edit ' : ''}
                              {mp.can_delete ? 'delete ' : ''}
                              {mp.can_create_folder ? 'mkdir' : ''}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {detail.is_leader && (
                  <form className="row" onSubmit={handleCreateFolder} style={{ marginTop: 10 }}>
                    <div className="field" style={{ flex: 1, margin: 0 }}>
                      <input
                        placeholder="New folder name (e.g. api-specs)"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                      />
                    </div>
                    <button className="btn sm">Add Folder</button>
                  </form>
                )}
              </div>

              <div className="card">
                <h2>Project Members</h2>
                <div className="list">
                  {detail.members.map((m: any) => (
                    <div key={m.user_id}>
                      <Avatar name={m.name} />
                      <div style={{ flex: 1 }}>
                        <b>{m.name}</b>
                        <div className="mut" style={{ fontSize: 12 }}>{m.email}</div>
                      </div>
                      <span className="chip">{m.role}</span>
                    </div>
                  ))}
                </div>
                {detail.is_leader && (
                  <form className="row" style={{ marginTop: 12 }} onSubmit={handleAddMember}>
                    <div className="field" style={{ flex: 1, margin: 0 }}>
                      <input
                        type="email"
                        placeholder="Invite registered user by email"
                        value={memberEmail}
                        onChange={(e) => setMemberEmail(e.target.value)}
                      />
                    </div>
                    <div className="field" style={{ width: 140, margin: 0 }}>
                      <select value={memberRole} onChange={(e) => setMemberRole(e.target.value)}>
                        <option value="Frontend Dev">Frontend Dev</option>
                        <option value="Backend Dev">Backend Dev</option>
                        <option value="Database Dev">Database Dev</option>
                        <option value="Member">Member</option>
                      </select>
                    </div>
                    <button className="btn sm">Invite</button>
                  </form>
                )}
              </div>
            </div>

            <div className="grid" style={{ alignContent: 'start' }}>
              {detail.is_leader && (
                <div className="card">
                  <div className="row sp">
                    <div>
                      <h2>Assign Folder Permissions</h2>
                      <p className="mut" style={{ fontSize: 12, marginTop: 4 }}>
                        All teammates are listed below — set permissions per folder.
                      </p>
                    </div>
                    <select
                      value={permFolderId}
                      onChange={(e) => setPermFolderId(Number(e.target.value))}
                      style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '7px 12px', background: '#fff' }}
                    >
                      <option value="">Select folder</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>/{f.name}</option>
                      ))}
                    </select>
                  </div>

                  {!detail.teammates || detail.teammates.length === 0 ? (
                    <p className="mut" style={{ marginTop: 14 }}>
                      No teammates yet. Invite a teammate on the left or add members to your team.
                    </p>
                  ) : (
                    <div className="list" style={{ marginTop: 12 }}>
                      {detail.teammates.map((tm: any) => {
                        const flags = permDrafts[tm.user_id] || {
                          can_view: false,
                          can_upload: false,
                          can_edit: false,
                          can_delete: false,
                          can_create_folder: false,
                        }
                        return (
                          <div key={tm.user_id} style={{ display: 'block', padding: '12px 0' }}>
                            <div className="row sp">
                              <div className="row" style={{ gap: 10 }}>
                                <Avatar name={tm.name} />
                                <div>
                                  <b>{tm.name}</b>{' '}
                                  <span className="chip">{tm.in_project ? tm.role : 'Team Member'}</span>
                                  <div className="mut" style={{ fontSize: 11 }}>{tm.email}</div>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="btn sm"
                                onClick={() => handleSaveTeammatePermission(tm.user_id, tm.name)}
                              >
                                Save
                              </button>
                            </div>
                            <div className="row" style={{ flexWrap: 'wrap', marginTop: 10, gap: 14 }}>
                              {(['can_view', 'can_upload', 'can_edit', 'can_delete', 'can_create_folder'] as const).map((key) => (
                                <label key={key} className="row" style={{ gap: 6, fontSize: 12 }}>
                                  <input
                                    type="checkbox"
                                    checked={flags[key]}
                                    onChange={(e) => toggleTeammateFlag(tm.user_id, key, e.target.checked)}
                                  />
                                  {key.replace('can_', '')}
                                </label>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="card">
                <h2>Change Requests &amp; Approvals</h2>
                <form onSubmit={handleSubmitChangeRequest} style={{ marginTop: 12 }}>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <input
                      placeholder="Change title (e.g. Update login validation)"
                      value={crTitle}
                      onChange={(e) => setCrTitle(e.target.value)}
                    />
                  </div>
                  <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 10 }}>
                    <div className="field" style={{ margin: 0 }}>
                      <input
                        placeholder="Branch name"
                        value={crBranch}
                        onChange={(e) => setCrBranch(e.target.value)}
                      />
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <input
                        placeholder="Files changed (e.g. auth.py +24/-5)"
                        value={crDiff}
                        onChange={(e) => setCrDiff(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <input
                      placeholder="Description of changes..."
                      value={crDesc}
                      onChange={(e) => setCrDesc(e.target.value)}
                    />
                  </div>
                  <button className="btn sm">Submit for Review</button>
                </form>

                <div className="list" style={{ marginTop: 12 }}>
                  {changes.length === 0 ? (
                    <p className="mut">No change requests submitted yet.</p>
                  ) : (
                    changes.map((cr) => (
                      <div key={cr.id} style={{ display: 'block', padding: '12px 0' }}>
                        <div className="row sp">
                          <b>{cr.title}</b>
                          <span className={`chip ${cr.status === 'approved' ? 'ok' : cr.status === 'rejected' ? 'err' : ''}`}>
                            {cr.status}
                          </span>
                        </div>
                        <div className="mut" style={{ fontSize: 12, marginTop: 4 }}>
                          By {cr.submitted_by_name} · branch: <code>{cr.branch_name}</code>{' '}
                          {cr.diff_summary && `· ${cr.diff_summary}`}
                        </div>
                        {cr.description && <div style={{ fontSize: 13, marginTop: 4 }}>{cr.description}</div>}
                        {cr.review_note && (
                          <div className="mut" style={{ fontSize: 12, marginTop: 4 }}>
                            Review note: {cr.review_note}
                          </div>
                        )}
                        {detail.is_leader && cr.status === 'pending' && (
                          <div className="row" style={{ marginTop: 8 }}>
                            <button type="button" className="btn sm" onClick={() => handleReviewChange(cr.id, 'approve')}>
                              Approve &amp; Merge
                            </button>
                            <button type="button" className="btn o sm" onClick={() => handleReviewChange(cr.id, 'reject')}>
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
