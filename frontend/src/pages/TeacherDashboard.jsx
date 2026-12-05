import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import { getTeacherDashboard } from '../services/dashboardService'

function TeacherDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const data = await getTeacherDashboard()
        setStats(data)
      } catch (err) {
        console.error('Teacher dashboard loading failed:', err)
        setError('Unable to load your teacher overview. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    loadDashboard()
  }, [])

  const cards = [
    ['Total Bookings', stats?.total_bookings ?? 0],
    ['Upcoming Trips', stats?.upcoming_trips ?? 0],
    ['Pending Bookings', stats?.pending_bookings ?? 0],
    ['Enquiries', stats?.total_enquiries ?? 0],
  ]

  return (
    <div className="app">
      <Navbar />
      <main className="dashboard teacher-dashboard">
        <section className="dashboard-welcome">
          <p className="section-label">TEACHER TRAVEL SPACE</p>
          <h1>Welcome, {user?.first_name || user?.username}!</h1>
          <p>Manage your account and explore travel options for your school or college.</p>
        </section>

        <section className="dashboard-section">
          <div className="dashboard-section-heading">
            <p className="section-label">YOUR OVERVIEW</p>
            <h2>Trip Summary</h2>
          </div>
          {loading ? (
            <p className="empty-message">Loading your overview...</p>
          ) : error ? (
            <p className="error-message">{error}</p>
          ) : (
            <div className="dashboard-overview">
              {cards.map(([label, value]) => (
                <div className="dashboard-overview-card" key={label}>
                  <div><h2>{value}</h2><p>{label}</p></div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="dashboard-section">
          <div className="dashboard-section-heading">
            <p className="section-label">QUICK ACCESS</p>
            <h2>Your Account</h2>
          </div>
          <div className="dashboard-grid">
            <Link to="/profile" className="dashboard-card">
              <h2>My Profile</h2><p>Update your contact and account information.</p>
            </Link>
            <Link to="/change-password" className="dashboard-card">
              <h2>Change Password</h2><p>Keep your account secure.</p>
            </Link>
            <Link to="/packages" className="dashboard-card">
              <h2>Explore Packages</h2><p>Browse available travel packages.</p>
            </Link>
          </div>
        </section>

        <p className="empty-message">Student trip organisation, authorisation documents and teacher-specific booking tools will be completed in Phase 5.</p>
      </main>
    </div>
  )
}

export default TeacherDashboard
