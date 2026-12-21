import { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import { apiRequest } from '../lib/api'
import { getSocket } from '../lib/socket'

/**
 * Settings & System Diagnostics page showing Docker MinIO storage status,
 * Socket.IO connection state, and configured upload safety limits.
 */
export default function Settings() {
  const [storage, setStorage] = useState<any>(null)
  const [socketConnected, setSocketConnected] = useState(false)

  /** Fetch storage and upload limit configuration from the backend. */
  async function loadStatus(): Promise<void> {
    try {
      const s = await apiRequest('/api/storage/status')
      setStorage(s)
    } catch {
      setStorage(null)
    }
  }

  useEffect(() => {
    loadStatus()
    const socket = getSocket()
    setSocketConnected(socket.connected)
    const onConnect = () => setSocketConnected(true)
    const onDisconnect = () => setSocketConnected(false)
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
    }
  }, [])

  return (
    <Layout>
      <div className="pad">
        <h1>Settings &amp; System Status</h1>
        <p className="sub">Docker file storage, Socket.IO real-time status, and safety limits.</p>

        <div className="two" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 18 }}>
          <div className="card">
            <h2>Docker File Upload Service</h2>
            <div className="list" style={{ marginTop: 10 }}>
              <div className="sp">
                <span>Storage Mode</span>
                <span className="chip ok">{storage?.mode || 'checking...'}</span>
              </div>
              <div className="sp">
                <span>Target Bucket / Path</span>
                <code>{storage?.target || '—'}</code>
              </div>
              <div className="sp">
                <span>Max File Upload Size</span>
                <b>{storage?.max_file_size_mb ?? 100} MB</b>
              </div>
              <div className="sp">
                <span>Stored Active Files</span>
                <b>{storage?.total_files ?? 0}</b>
              </div>
            </div>
          </div>

          <div className="card">
            <h2>Socket.IO Real-Time Engine</h2>
            <div className="list" style={{ marginTop: 10 }}>
              <div className="sp">
                <span>Socket.IO Connection</span>
                <span className={`chip ${socketConnected ? 'ok' : 'err'}`}>
                  {socketConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <div className="sp">
                <span>Chat Rooms</span>
                <b>Enabled (MySQL persisted)</b>
              </div>
              <div className="sp">
                <span>Live Upload Progress</span>
                <b>Enabled (upload_progress)</b>
              </div>
              <div className="sp">
                <span>ZIP Zip-Slip Protection</span>
                <b>Active</b>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}
