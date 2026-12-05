import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { getManagerDashboard } from '../services/dashboardService'

function ManagerDashboard() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = async () => {
    setLoading(true)
    setError('')
    try {
      setStats(await getManagerDashboard())
    } catch (err) {
      console.error('Manager dashboard loading failed:', err)
      setError('Unable to load the manager dashboard. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadDashboard() }, [])

  const cards = [
    { icon: '🧭', label: 'Total Packages', value: stats?.total_packages, to: '/manager/packages' },
    { icon: '🌿', label: 'Published Packages', value: stats?.published_packages, to: '/manager/packages?status=published' },
    { icon: '🧳', label: 'Total Bookings', value: stats?.total_bookings, to: '/manager/bookings' },
    { icon: '⏳', label: 'Pending Bookings', value: stats?.pending_bookings, to: '/manager/bookings?status=pending' },
    { icon: '✉️', label: 'New Enquiries', value: stats?.new_enquiries, to: '/manager/enquiries?status=pending' },
    { icon: '🧑‍✈️', label: 'Total Guides', value: stats?.total_guides, to: '/manager/guides' },
  ]

  return <div className="app"><Navbar />
    <main className="dashboard manager-dashboard">
      <section className="dashboard-welcome">
        <p className="section-label">UNKNOWN ROADS MANAGEMENT</p>
        <h1>Manager Dashboard</h1>
        <p>Manage packages, bookings, customer enquiries and guides.</p>
      </section>
      <section className="dashboard-section">
        <div className="dashboard-section-heading"><p className="section-label">BUSINESS OVERVIEW</p><h2>Company Summary</h2></div>
        {loading && <p className="empty-message">Loading management summary...</p>}
        {error && <div className="error-message">{error}<br /><button type="button" className="dashboard-retry-button" onClick={loadDashboard}>Try Again</button></div>}
        {!loading && !error && stats && <div className="dashboard-overview manager-overview">
          {cards.map(card => <Link className="dashboard-overview-card manager-stat-card" key={card.label} to={card.to}>
            <span className="dashboard-icon">{card.icon}</span><div><h2>{card.value ?? 0}</h2><p>{card.label}</p></div><span className="manager-stat-arrow">→</span>
          </Link>)}
        </div>}
      </section>
      <section className="manager-quick-links">
        <h2>Quick Management</h2>
        <div><Link to="/manager/packages/new">+ Add Package</Link><Link to="/manager/bookings">View Bookings</Link><Link to="/manager/enquiries">View Enquiries</Link><Link to="/manager/guides">Manage Guides</Link></div>
      </section>
    </main>
  </div>
}
export default ManagerDashboard
