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
  const isPending = user?.teacher_application_status !== 'approved'

  useEffect(() => {
    if (isPending) {
      setLoading(false)
      return
    }

    let active = true
    const loadDashboard = async () => {
      try {
        const data = await getTeacherDashboard()
        if (active) setStats(data)
      } catch (err) {
        console.error('Teacher dashboard loading failed:', err)
        if (active) setError('Unable to load your institute overview. Please try again.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDashboard()
    return () => { active = false }
  }, [isPending])

  const cards = [
    ['Student Trips Booked', stats?.student_trips_booked ?? 0],
    ['Total Bookings', stats?.total_bookings ?? 0],
    ['Upcoming Trips', stats?.upcoming_trips ?? 0],
    ['Pending Bookings', stats?.pending_bookings ?? 0],
  ]

  return (
    <div className="app">
      <Navbar />
      <main className="dashboard teacher-dashboard">
        <section className="dashboard-welcome">
          <p className="section-label">UNKNOWN ROADS · INSTITUTE PORTAL</p>
          <h1>Welcome, {user?.first_name || user?.username}!</h1>
          <p>Organise educational trips for your school or college.</p>
        </section>

        {isPending ? (
          <section className="dashboard-section">
            <div className="dashboard-card">
              <h2>Teacher verification pending</h2>
              <p>Your institution details and proof have been submitted. You can access student-trip features after manager approval.</p>
            </div>
          </section>
        ) : (
          <>
            <section className="dashboard-section">
              <div className="dashboard-section-heading">
                <p className="section-label">INSTITUTE OVERVIEW</p>
                <h2>{stats?.institution_name || user?.teacher_institution_name || 'Your Institution'}</h2>
                <p>{stats?.designation || user?.teacher_designation || 'Verified teacher'}{(stats?.institution_location || user?.teacher_institution_location) ? ` · ${stats?.institution_location || user?.teacher_institution_location}` : ''}</p>
              </div>
              {loading ? <p className="empty-message">Loading your overview...</p> : error ? <p className="error-message">{error}</p> : (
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
                <p className="section-label">INSTITUTE SERVICES</p>
                <h2>Manage Student Trips</h2>
              </div>
              <div className="dashboard-grid">
                <Link to="/teacher/student-trips" className="dashboard-card">
                  <h2>Explore Student Trips</h2><p>Browse trips designed for schools and colleges.</p>
                </Link>
                <Link to="/my-bookings" className="dashboard-card">
                  <h2>My Student Trip Bookings</h2><p>Track requests, approvals and upcoming trips.</p>
                </Link>
                <Link to="/profile" className="dashboard-card">
                  <h2>Institute & Account Profile</h2><p>View and update your contact information.</p>
                </Link>
                <Link to="/change-password" className="dashboard-card">
                  <h2>Change Password</h2><p>Keep your institute account secure.</p>
                </Link>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default TeacherDashboard
