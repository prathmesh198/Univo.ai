import { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import Avatar from '../components/Avatar'
import Icon from '../components/Icon'
import { apiRequest } from '../lib/api'

/**
 * Knowledge & Audit Trail page showing project collaboration guidelines
 * and live activity logs recorded by the backend.
 */
export default function Knowledge() {
  const [activities, setActivities] = useState<any[]>([])

  /** Fetch recent workspace activity audit logs from the dashboard API. */
  async function loadAudit(): Promise<void> {
    try {
      const res = await apiRequest<{ activities: any[] }>('/api/dashboard')
      setActivities(res.activities || [])
    } catch {
      setActivities([])
    }
  }

  useEffect(() => {
    loadAudit()
  }, [])

  return (
    <Layout>
      <div className="pad">
        <h1>Knowledge &amp; Audit Trail</h1>
        <p className="sub">System architecture principles, folder RBAC rules, and workspace activity history.</p>

        <div className="two" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 18 }}>
          <div className="card">
            <h2>Collaboration Blueprint</h2>
            <div className="list" style={{ marginTop: 8 }}>
              <div style={{ display: 'block' }}>
                <b>1. Folder-Level Permissions</b>
                <p className="mut" style={{ fontSize: 13, marginTop: 4 }}>
                  Team Leaders assign view, upload, edit, delete, and create-folder rights per folder. Every endpoint verifies access on the backend.
                </p>
              </div>
              <div style={{ display: 'block' }}>
                <b>2. Immutable File &amp; ZIP Versioning</b>
                <p className="mut" style={{ fontSize: 13, marginTop: 4 }}>
                  Uploads never overwrite prior versions. SHA-256 checksums, ZIP manifests, and Zip-slip path validation keep archives safe and restorable.
                </p>
              </div>
              <div style={{ display: 'block' }}>
                <b>3. Change Request Approvals</b>
                <p className="mut" style={{ fontSize: 13, marginTop: 4 }}>
                  Members submit branch updates for review; only the Team Leader approves or rejects merges into the protected main project.
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="row sp">
              <h2>Recent Audit Activity</h2>
              <Icon n="book" />
            </div>
            {activities.length === 0 ? (
              <p className="mut" style={{ marginTop: 12 }}>No audit events recorded yet.</p>
            ) : (
              <div className="list" style={{ marginTop: 8 }}>
                {activities.map((a) => (
                  <div key={a.id}>
                    <Avatar name={a.user_name} />
                    <div style={{ flex: 1 }}>
                      <b>{a.user_name}</b> · {a.action}
                      {a.details && <div className="mut" style={{ fontSize: 12 }}>{a.details}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  )
}
