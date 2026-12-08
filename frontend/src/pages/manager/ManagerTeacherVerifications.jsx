import { useEffect, useState } from 'react'
import Navbar from '../../components/Navbar'
import {
  downloadTeacherProof,
  getTeacherApplications,
  reviewTeacherApplication,
} from '../../services/managerService'

function ManagerTeacherVerifications() {
  const [applications, setApplications] = useState([])
  const [statusFilter, setStatusFilter] = useState('pending')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadApplications = async () => {
    setLoading(true)
    setError('')
    try {
      setApplications(await getTeacherApplications(statusFilter))
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to load teacher applications.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadApplications() }, [statusFilter])

  const openDocument = async (application) => {
    setError('')
    try {
      await downloadTeacherProof(application.id)
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to download the verification document.')
    }
  }

  const approve = async (application) => {
    if (!window.confirm(`Approve ${application.first_name || application.username}'s teacher application?`)) return
    setBusyId(application.id)
    setError('')
    setMessage('')
    try {
      const result = await reviewTeacherApplication(application.id, { action: 'approve' })
      setMessage(result.message)
      await loadApplications()
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to approve this application.')
    } finally {
      setBusyId(null)
    }
  }

  const reject = async (application) => {
    const reason = window.prompt('Enter a reason for rejecting this application:')
    if (reason === null) return
    if (!reason.trim()) {
      setError('A rejection reason is required.')
      return
    }
    setBusyId(application.id)
    setError('')
    setMessage('')
    try {
      const result = await reviewTeacherApplication(application.id, {
        action: 'reject',
        rejection_reason: reason.trim(),
      })
      setMessage(result.message)
      await loadApplications()
    } catch (err) {
      setError(err.response?.data?.rejection_reason?.[0] || err.response?.data?.detail || 'Unable to reject this application.')
    } finally {
      setBusyId(null)
    }
  }

  return <div className="app">
    <Navbar />
    <main className="manager-page">
      <div className="manager-page-heading">
        <div>
          <p className="section-label">MANAGEMENT</p>
          <h1>Teacher Verification</h1>
          <p>Review institution details and verify teacher accounts.</p>
        </div>
      </div>

      <div className="manager-tabs">
        {[['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All applications']].map(([value, label]) => (
          <button key={value} className={statusFilter === value ? 'active' : ''} onClick={() => setStatusFilter(value)}>{label}</button>
        ))}
      </div>

      {error && <p className="manager-error">{error}</p>}
      {message && <p className="success-message">{message}</p>}
      {loading ? <p>Loading teacher applications...</p> : applications.length === 0 ? (
        <p className="empty-message">No {statusFilter === 'all' ? '' : statusFilter} teacher applications found.</p>
      ) : (
        <div className="manager-table-wrap">
          <table className="manager-table">
            <thead><tr><th>Applicant</th><th>Institution</th><th>Designation</th><th>Location</th><th>Submitted</th><th>Status</th><th>Proof & Actions</th></tr></thead>
            <tbody>
              {applications.map(application => <tr key={application.id}>
                <td><strong>{`${application.first_name || ''} ${application.last_name || ''}`.trim() || application.username}</strong><small>@{application.username}</small><small>{application.email}</small></td>
                <td>{application.institution_name}</td>
                <td>{application.designation}</td>
                <td>{application.institution_location}</td>
                <td>{new Date(application.created_at).toLocaleDateString()}</td>
                <td><span className={`manager-status ${application.status}`}>{application.status}</span>{application.rejection_reason && <small>{application.rejection_reason}</small>}</td>
                <td className="manager-actions">
                  <button type="button" onClick={() => openDocument(application)}>Download proof</button>
                  {application.status === 'pending' && <>
                    <button type="button" disabled={busyId === application.id} onClick={() => approve(application)}>{busyId === application.id ? 'Please wait...' : 'Approve'}</button>
                    <button type="button" disabled={busyId === application.id} onClick={() => reject(application)}>Reject</button>
                  </>}
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>
      )}
    </main>
  </div>
}

export default ManagerTeacherVerifications
