import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout'
import Icon from '../components/Icon'
import { apiRequest, downloadProtectedFile, uploadFormData } from '../lib/api'
import { getSocket, joinSocketRoom, leaveSocketRoom } from '../lib/socket'

interface ProjectOption {
  id: number
  name: string
  is_leader: boolean
}

interface FolderItem {
  id: number
  name: string
  path: string
  item_count: number
  my_permissions: {
    can_view: boolean
    can_upload: boolean
    can_edit: boolean
    can_delete: boolean
    can_create_folder: boolean
  }
}

interface FileItem {
  id: number
  filename: string
  file_type: string
  current_version: number
  size_bytes: number
  sha256: string
  uploaded_by: string
  updated_at: string
}

interface FileVersionItem {
  id: number
  version_number: number
  size_bytes: number
  sha256: string
  uploaded_by: string
  created_at: string
  is_current: boolean
}

interface ZipArchiveItem {
  id: number
  folder_id: number
  archive_name: string
  version_number: number
  size_bytes: number
  entry_count: number
  uploaded_by: string
  created_at: string
}

/** Format raw byte sizes into readable KB / MB labels. */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * Workspace File & ZIP Manager page.
 * Supports Docker MinIO / local versioned file uploads, safe ZIP extraction & restore,
 * folder-level RBAC checks, and live Socket.IO upload progress.
 */
export default function Workspace() {
  const [searchParams] = useSearchParams()
  const initialSearch = searchParams.get('q') || ''

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectId, setProjectId] = useState<number | null>(null)
  const [folders, setFolders] = useState<FolderItem[]>([])
  const [folderId, setFolderId] = useState<number | null>(null)
  const [files, setFiles] = useState<FileItem[]>([])
  const [archives, setArchives] = useState<ZipArchiveItem[]>([])
  const [storageInfo, setStorageInfo] = useState<any>(null)
  const [filterType, setFilterType] = useState('All')
  const [searchFilter, setSearchFilter] = useState(initialSearch)
  const [statusMsg, setStatusMsg] = useState('')
  const [uploadProgress, setUploadProgress] = useState<string>('')

  // Version & ZIP inspection modals
  const [versionModalFile, setVersionModalFile] = useState<FileItem | null>(null)
  const [versions, setVersions] = useState<FileVersionItem[]>([])
  const [zipDetail, setZipDetail] = useState<any>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const zipInputRef = useRef<HTMLInputElement>(null)

  /** Load projects and Docker MinIO/local storage status. */
  async function loadInitial(): Promise<void> {
    const [projList, storage] = await Promise.all([
      apiRequest<ProjectOption[]>('/api/projects'),
      apiRequest('/api/storage/status'),
    ])
    setProjects(projList)
    setStorageInfo(storage)

    const requestedProj = Number(searchParams.get('project'))
    if (requestedProj && projList.some((p) => p.id === requestedProj)) {
      setProjectId(requestedProj)
    } else if (projList.length > 0) {
      setProjectId(projList[0].id)
    }
  }

  /** Load folders and ZIP archives for the selected project. */
  async function loadProjectWorkspace(pid: number): Promise<void> {
    const [fList, aList] = await Promise.all([
      apiRequest<FolderItem[]>(`/api/projects/${pid}/folders`),
      apiRequest<ZipArchiveItem[]>(`/api/projects/${pid}/archives`),
    ])
    setFolders(fList)
    setArchives(aList)
    if (fList.length > 0) {
      const target = fList.find((f) => f.id === folderId) || fList[0]
      setFolderId(target.id)
    } else {
      setFolderId(null)
      setFiles([])
    }
  }

  /** Load files inside the selected folder (if user has 'view' permission). */
  async function loadFolderFiles(fid: number): Promise<void> {
    try {
      const list = await apiRequest<FileItem[]>(`/api/folders/${fid}/files`)
      setFiles(list)
    } catch (err: any) {
      setFiles([])
      setStatusMsg(err.message)
    }
  }

  /** Upload a regular file (up to 100 MB) into the selected folder as a new immutable version. */
  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const selected = e.target.files?.[0]
    if (!selected || !folderId) return
    setStatusMsg('')

    const form = new FormData()
    form.append('folder_id', String(folderId))
    form.append('file', selected)

    try {
      const res = await uploadFormData('/api/uploads/upload', form)
      setStatusMsg(`Uploaded ${res.filename} (v${res.version_number}) via ${res.storage_mode}.`)
      await loadFolderFiles(folderId)
      if (projectId) await loadProjectWorkspace(projectId)
      const storage = await apiRequest('/api/storage/status')
      setStorageInfo(storage)
    } catch (err: any) {
      setStatusMsg(err.message)
    } finally {
      e.target.value = ''
    }
  }

  /** Upload and safely extract a versioned ZIP archive into the selected folder. */
  async function handleZipUpload(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const selected = e.target.files?.[0]
    if (!selected || !folderId) return
    setStatusMsg('')

    const form = new FormData()
    form.append('folder_id', String(folderId))
    form.append('file', selected)

    try {
      const res = await uploadFormData('/api/archives/upload', form)
      setStatusMsg(`ZIP v${res.version_number} extracted (${res.entry_count} files).`)
      await loadFolderFiles(folderId)
      if (projectId) await loadProjectWorkspace(projectId)
    } catch (err: any) {
      setStatusMsg(err.message)
    } finally {
      e.target.value = ''
    }
  }

  /** Open the version history modal for a file. */
  async function openVersions(file: FileItem): Promise<void> {
    setVersionModalFile(file)
    const list = await apiRequest<FileVersionItem[]>(`/api/files/${file.id}/versions`)
    setVersions(list)
  }

  /** Restore an older version of a file as a new current version. */
  async function handleRestoreVersion(fileId: number, versionNumber: number): Promise<void> {
    try {
      const res = await apiRequest(`/api/files/${fileId}/restore/${versionNumber}`, { method: 'POST' })
      setStatusMsg(res.message)
      setVersionModalFile(null)
      if (folderId) await loadFolderFiles(folderId)
    } catch (err: any) {
      setStatusMsg(err.message)
    }
  }

  /** Soft-delete a file from the active folder. */
  async function handleDeleteFile(fileId: number): Promise<void> {
    try {
      await apiRequest(`/api/files/${fileId}`, { method: 'DELETE' })
      setStatusMsg('File removed from folder (previous versions remain archived).')
      if (folderId) await loadFolderFiles(folderId)
    } catch (err: any) {
      setStatusMsg(err.message)
    }
  }

  /** Inspect extracted entries and diff statuses of a ZIP archive version. */
  async function openZipDetail(archiveId: number): Promise<void> {
    const res = await apiRequest(`/api/archives/${archiveId}/versions`)
    setZipDetail(res)
  }

  /** Restore all files from a selected ZIP archive version (Team Leader only). */
  async function handleRestoreArchive(archiveId: number): Promise<void> {
    try {
      const res = await apiRequest(`/api/archives/${archiveId}/restore`, { method: 'POST' })
      setStatusMsg(res.message)
      setZipDetail(null)
      if (folderId) await loadFolderFiles(folderId)
    } catch (err: any) {
      setStatusMsg(err.message)
    }
  }

  useEffect(() => {
    loadInitial()
  }, [])

  useEffect(() => {
    if (!projectId) return
    loadProjectWorkspace(projectId)

    const room = `project_${projectId}`
    joinSocketRoom(room)
    const socket = getSocket()

    const onProgress = (data: any) => {
      if (data.project_id === projectId) {
        setUploadProgress(`${data.user_name} uploading ${data.filename}: ${data.percent}%`)
        if (data.percent >= 100) {
          setTimeout(() => setUploadProgress(''), 2500)
        }
      }
    }
    const onUploaded = () => {
      if (folderId) loadFolderFiles(folderId)
    }
    const onZip = () => {
      loadProjectWorkspace(projectId)
      if (folderId) loadFolderFiles(folderId)
    }

    socket.on('upload_progress', onProgress)
    socket.on('file_uploaded', onUploaded)
    socket.on('zip_processed', onZip)

    return () => {
      socket.off('upload_progress', onProgress)
      socket.off('file_uploaded', onUploaded)
      socket.off('zip_processed', onZip)
      leaveSocketRoom(room)
    }
  }, [projectId, folderId])

  useEffect(() => {
    if (folderId) {
      loadFolderFiles(folderId)
    }
  }, [folderId])

  const activeProject = projects.find((p) => p.id === projectId)
  const activeFolder = folders.find((f) => f.id === folderId)

  const filteredFiles = files.filter((f) => {
    const matchType = filterType === 'All' || f.file_type === filterType
    const matchSearch = !searchFilter || f.filename.toLowerCase().includes(searchFilter.toLowerCase())
    return matchType && matchSearch
  })

  return (
    <Layout>
      <div className="pad">
        <div className="row sp" style={{ margin: '10px 0 16px' }}>
          <div className="row" style={{ gap: 18 }}>
            <div className="ic" style={{ width: 68, height: 68, borderRadius: 20, background: '#fff' }}>
              <Icon n="folder" />
            </div>
            <div>
              <h1>Workspace</h1>
              <p className="sub">Folder-protected versioned file uploads &amp; safe ZIP archives.</p>
            </div>
          </div>

          <div className="row">
            <input ref={fileInputRef} type="file" hidden onChange={handleFileUpload} />
            <input ref={zipInputRef} type="file" accept=".zip" hidden onChange={handleZipUpload} />
            <button
              type="button"
              className="btn o"
              disabled={!activeFolder?.my_permissions.can_upload}
              onClick={() => zipInputRef.current?.click()}
            >
              <Icon n="up" /> Upload ZIP
            </button>
            <button
              type="button"
              className="btn"
              disabled={!activeFolder?.my_permissions.can_upload}
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon n="up" /> Upload File
            </button>
          </div>
        </div>

        {statusMsg && <div className="banner">{statusMsg}</div>}
        {uploadProgress && <div className="banner">⚡ Live Socket.IO: {uploadProgress}</div>}

        <div className="row sp card" style={{ padding: '12px 20px', marginBottom: 16, flexWrap: 'wrap' }}>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <span className="mut">Project:</span>
            <select
              value={projectId || ''}
              onChange={(e) => setProjectId(Number(e.target.value))}
              style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '6px 12px', background: '#fff' }}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {(['All', 'PDF', 'Image', 'Code', 'Document'] as const).map((t) => (
              <button
                type="button"
                key={t}
                className={`pill ${filterType === t ? 'active' : ''}`}
                style={{ padding: '6px 14px' }}
                onClick={() => setFilterType(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            placeholder="Filter files..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            style={{ border: '1px solid var(--line)', borderRadius: 20, padding: '6px 14px' }}
          />
        </div>

        <div className="two" style={{ gridTemplateColumns: '1fr 330px' }}>
          <div>
            <div className="folders" style={{ marginTop: 0 }}>
              {folders.map((f) => (
                <button
                  type="button"
                  key={f.id}
                  onClick={() => setFolderId(f.id)}
                  className="card"
                  style={{
                    padding: 16,
                    textAlign: 'left',
                    border: f.id === folderId ? '2px solid var(--ink)' : '1px solid #ececee',
                  }}
                >
                  <div className="row sp">
                    <Icon n="folder" />
                    <span className="chip">{f.item_count}</span>
                  </div>
                  <b style={{ display: 'block', marginTop: 10 }}>/{f.name}</b>
                  <span className="mut" style={{ fontSize: 11 }}>
                    {f.my_permissions.can_upload ? 'Upload allowed' : f.my_permissions.can_view ? 'View only' : 'No access'}
                  </span>
                </button>
              ))}
            </div>

            <div className="card">
              <div className="row sp" style={{ marginBottom: 10 }}>
                <h2>Files in /{activeFolder?.name || '—'}</h2>
                <span className="mut" style={{ fontSize: 12 }}>Max 100 MB · Immutable versions</span>
              </div>
              {filteredFiles.length === 0 ? (
                <p className="mut">No files in this folder yet. Upload a file or ZIP archive.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Ver</th>
                      <th>Size</th>
                      <th>Uploader</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredFiles.map((f) => (
                      <tr key={f.id}>
                        <td>
                          <span className="row">
                            <Icon n="file" /> {f.filename}
                          </span>
                        </td>
                        <td><span className="chip">{f.file_type}</span></td>
                        <td><b>v{f.current_version}</b></td>
                        <td>{formatBytes(f.size_bytes)}</td>
                        <td className="mut">{f.uploaded_by}</td>
                        <td>
                          <div className="row" style={{ gap: 8 }}>
                            <button
                              type="button"
                              className="btn o sm"
                              onClick={() => downloadProtectedFile(f.id, f.filename)}
                            >
                              Download
                            </button>
                            <button type="button" className="btn o sm" onClick={() => openVersions(f)}>
                              Versions
                            </button>
                            {activeFolder?.my_permissions.can_delete && (
                              <button type="button" className="btn o sm" onClick={() => handleDeleteFile(f.id)}>
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="grid" style={{ alignContent: 'start' }}>
            <div className="card" style={{ textAlign: 'center' }}>
              <h2 style={{ textAlign: 'left' }}>Docker Upload Storage</h2>
              <div className="ring">
                <div>{storageInfo?.total_files ?? 0}</div>
              </div>
              <b>{formatBytes(storageInfo?.total_bytes ?? 0)} stored</b>
              <div className="mut" style={{ fontSize: 12, marginTop: 6 }}>
                Backend mode: <b>{storageInfo?.mode || 'local'}</b>
              </div>
              <div className="mut" style={{ fontSize: 11, marginTop: 4 }}>
                {storageInfo?.mode === 'docker-minio'
                  ? `Connected to Docker MinIO bucket '${storageInfo?.target}'`
                  : 'Local disk fallback active (Docker Compose switches to MinIO automatically)'}
              </div>
            </div>

            <div className="card">
              <h2>ZIP Archive Versions</h2>
              {archives.length === 0 ? (
                <p className="mut" style={{ marginTop: 10 }}>No ZIP archives uploaded yet.</p>
              ) : (
                <div className="list">
                  {archives.map((a) => (
                    <div key={a.id} style={{ display: 'block', padding: '10px 0' }}>
                      <div className="row sp">
                        <b>{a.archive_name} (v{a.version_number})</b>
                        <span className="chip">{a.entry_count} files</span>
                      </div>
                      <div className="mut" style={{ fontSize: 12, marginTop: 4 }}>
                        {formatBytes(a.size_bytes)} · by {a.uploaded_by}
                      </div>
                      <div className="row" style={{ marginTop: 8 }}>
                        <button type="button" className="btn o sm" onClick={() => openZipDetail(a.id)}>
                          View Diff
                        </button>
                        {activeProject?.is_leader && (
                          <button type="button" className="btn sm" onClick={() => handleRestoreArchive(a.id)}>
                            Restore
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {versionModalFile && (
          <div className="modal-bg" onClick={() => setVersionModalFile(null)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="row sp" style={{ marginBottom: 14 }}>
                <h2>Version History — {versionModalFile.filename}</h2>
                <button type="button" className="btn o sm" onClick={() => setVersionModalFile(null)}>Close</button>
              </div>
              <div className="list">
                {versions.map((v) => (
                  <div key={v.id} style={{ display: 'block' }}>
                    <div className="row sp">
                      <b>v{v.version_number} {v.is_current && <span className="chip ok">Current</span>}</b>
                      <span>{formatBytes(v.size_bytes)}</span>
                    </div>
                    <div className="mut" style={{ fontSize: 12, marginTop: 4 }}>
                      By {v.uploaded_by} · SHA-256: <code>{v.sha256.slice(0, 16)}...</code>
                    </div>
                    <div className="row" style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn o sm"
                        onClick={() => downloadProtectedFile(versionModalFile.id, versionModalFile.filename, v.version_number)}
                      >
                        Download v{v.version_number}
                      </button>
                      {!v.is_current && activeFolder?.my_permissions.can_edit && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => handleRestoreVersion(versionModalFile.id, v.version_number)}
                        >
                          Restore v{v.version_number}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {zipDetail && (
          <div className="modal-bg" onClick={() => setZipDetail(null)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="row sp" style={{ marginBottom: 14 }}>
                <h2>{zipDetail.archive_name} (v{zipDetail.version_number})</h2>
                <button type="button" className="btn o sm" onClick={() => setZipDetail(null)}>Close</button>
              </div>
              <div className="list">
                {zipDetail.contents.map((c: any) => (
                  <div key={c.id}>
                    <div style={{ flex: 1 }}>
                      <b>{c.relative_path}</b>
                      <div className="mut" style={{ fontSize: 11 }}>{formatBytes(c.size_bytes)}</div>
                    </div>
                    <span className={`chip ${c.change_status === 'added' ? 'ok' : ''}`}>{c.change_status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
