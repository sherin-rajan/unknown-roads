import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { getManagerDashboard } from '../../services/dashboardService'
import { imageUrl, formatDate } from '../../utils/format'
import './ManagerDashboard.css'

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
      setError('Unable to load the manager dashboard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const cards = [
    {
      icon: '🧭',
      label: 'Total Packages',
      value: stats?.total_packages,
      to: '/manager/packages',
      tone: 'green',
    },
    {
      icon: '✓',
      label: 'Published Packages',
      value: stats?.published_packages,
      to: '/manager/packages?status=published',
      tone: 'green',
    },
    {
      icon: '🧳',
      label: 'Total Bookings',
      value: stats?.total_bookings,
      to: '/manager/bookings',
      tone: 'blue',
    },
    {
      icon: '⏳',
      label: 'Pending Bookings',
      value: stats?.pending_bookings,
      to: '/manager/bookings?status=pending',
      tone: 'orange',
    },
    {
      icon: '✉️',
      label: 'New Enquiries',
      value: stats?.new_enquiries,
      to: '/manager/enquiries',
      tone: 'purple',
    },
    {
      icon: '🧑‍✈️',
      label: 'Total Guides',
      value: stats?.total_guides,
      to: '/manager/guides',
      tone: 'blue',
    },
  ]

const managementCards = [
  {
    icon: '🧭',
    title: 'Manage Packages',
    description: 'Create, update and manage travel packages.',
    to: '/manager/packages',
  },
  {
    icon: '🧳',
    title: 'Manage Bookings',
    description: 'View customer reservations and update booking status.',
    to: '/manager/bookings',
  },
  {
    icon: '⭐',
    title: 'Customer Reviews',
    description: 'View and manage customer feedback and ratings.',
    to: '/manager/reviews',
  },
  {
    icon: '✉️',
    title: 'Enquiries',
    description: 'View and respond to customer enquiries.',
    to: '/manager/enquiries',
  },
  {
    icon: '🧑‍✈️',
    title: 'Manage Guides',
    description: 'Add, update and manage tour guides.',
    to: '/manager/guides',
  },
  {
    icon: '🎓',
    title: 'Teacher Verification',
    description: 'Review and approve teacher applications.',
    to: '/manager/teacher-applications',
  },
]


  const monthly = stats?.monthly_bookings || []
  const maxBookings = Math.max(
    ...monthly.map(item => item.total),
    1
  )

  const statuses = stats?.booking_status_breakdown || []

  return (
    <div className="app manager-dashboard-page">
      <Navbar />

      <main className="manager-dashboard-new">

        <header className="manager-dashboard-heading">
          <div>
            <p className="section-label">UNKNOWN ROADS MANAGEMENT</p>
            <h1>Manager Dashboard</h1>
            <p>Business overview and travel operations</p>
          </div>

          <button
            type="button"
            className="manager-refresh"
            onClick={loadDashboard}
            disabled={loading}
          >
            ↻ Refresh
          </button>
        </header>

        {loading && (
          <p className="empty-message">Loading dashboard...</p>
        )}

        {error && (
          <div className="error-message">
            {error}
            <button onClick={loadDashboard}>Try Again</button>
          </div>
        )}

        {!loading && !error && stats && (
          <>
            {/* Statistics */}
            <section className="manager-stat-grid">
              {cards.map(card => (
                <Link
                  to={card.to}
                  key={card.label}
                  className={`manager-stat-box stat-${card.tone}`}
                >
                  <span className="manager-stat-icon">
                    {card.icon}
                  </span>

                  <div>
                    <h2>{card.value ?? 0}</h2>
                    <p>{card.label}</p>
                  </div>
                </Link>
              ))}
            </section>


            {/* Management shortcuts */}
            <section className="manager-management-section">
              <div className="manager-section-heading">
                <div>
                  <h2>Management</h2>
                  <p>Access and manage all your travel operations.</p>
                </div>
              </div>

              <div className="manager-management-grid">
                {managementCards.map(card => (
                  <Link
                    to={card.to}
                    key={card.title}
                    className="manager-management-card"
                  >
                    <div className="manager-management-icon">
                      {card.icon}
                    </div>

                    <div className="manager-management-content">
                      <h3>{card.title}</h3>
                      <p>{card.description}</p>
                    </div>

                    <span className="manager-management-arrow">
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </section>


            {/* Analytics */}
            <section className="manager-analytics-grid">

              <div className="manager-data-panel">
                <div className="manager-panel-heading">
                  <div>
                    <h2>Booking Analytics</h2>
                    <p>Bookings over the last six months</p>
                  </div>
                </div>

                <div className="manager-bar-chart">
                  {monthly.map(item => (
                    <div className="manager-bar-item" key={item.month}>
                      <strong>{item.total}</strong>

                      <div className="manager-bar-track">
                        <div
                          className="manager-bar"
                          style={{
                            height: `${Math.max(
                              5,
                              (item.total / maxBookings) * 100
                            )}%`,
                          }}
                        />
                      </div>

                      <small>
                        {new Date(
                          `${item.month}-01T00:00:00`
                        ).toLocaleDateString('en', {
                          month: 'short',
                        })}
                      </small>
                    </div>
                  ))}
                </div>
              </div>

              <div className="manager-data-panel">
                <div className="manager-panel-heading">
                  <div>
                    <h2>Booking Status</h2>
                    <p>Current booking distribution</p>
                  </div>
                </div>

                {statuses.length ? (
                  <div className="manager-status-list">
                    {statuses.map(item => (
                      <div
                        className="manager-status-row"
                        key={item.booking_status}
                      >
                        <span>
                          <i className={`status-dot status-${item.booking_status}`} />
                          {item.booking_status.replaceAll('_', ' ')}
                        </span>
                        <strong>{item.total}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="empty-message">No booking records yet.</p>
                )}
              </div>
            </section>

            {/* Upcoming departures */}
            <section className="manager-data-panel manager-wide-panel">
              <div className="manager-panel-heading">
                <div>
                  <h2>Upcoming Departures</h2>
                  <p>Next scheduled travel packages</p>
                </div>

                <Link to="/manager/packages">View packages →</Link>
              </div>

              {stats.upcoming_departures?.length ? (
                <div className="manager-departure-list">
                  {stats.upcoming_departures.map(item => (
                    <Link
                      to={`/manager/packages/${item.package_id}`}
                      className="manager-departure-item"
                      key={item.id}
                    >
                      <img
                        src={imageUrl(
                          item.cover_image,
                          'https://placehold.co/120x90?text=Trip'
                        )}
                        alt={item.package_name}
                      />

                      <div>
                        <strong>{item.package_name}</strong>
                        <small>
                          {formatDate(item.start_date)} – {formatDate(item.end_date)}
                        </small>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="empty-message">
                  No upcoming departures.
                </p>
              )}
            </section>

            {/* Recent bookings and applications */}
            <section className="manager-bottom-grid">

              <div className="manager-data-panel">
                <div className="manager-panel-heading">
                  <div>
                    <h2>Recent Bookings</h2>
                    <p>Latest customer reservations</p>
                  </div>
                  <Link to="/manager/bookings">View all →</Link>
                </div>

                {stats.recent_bookings?.length ? (
                  <div className="manager-recent-list">
                    {stats.recent_bookings.map(item => (
                      <div className="manager-recent-item" key={item.id}>
                        <div>
                          <strong>{item.package_name}</strong>
                          <small>{item.customer} · {formatDate(item.departure_start_date)}</small>
                        </div>

                        <span className={`manager-status-pill status-${item.booking_status}`}>
                          {item.booking_status.replaceAll('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="empty-message">No bookings yet.</p>
                )}
              </div>

              <div className="manager-data-panel manager-teacher-panel">
                <div className="manager-panel-heading">
                  <div>
                    <h2>Teacher Applications</h2>
                    <p>Applications awaiting verification</p>
                  </div>
                </div>

                <div className="manager-teacher-count">
                  <strong>{stats.pending_teacher_applications ?? 0}</strong>
                  <span>Pending applications</span>
                </div>

                <Link to="/manager/teacher-applications">
                  Review applications →
                </Link>
              </div>

            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default ManagerDashboard
