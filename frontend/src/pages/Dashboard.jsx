import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import StatusBadge from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { getCustomerDashboard } from '../services/dashboardService'
import { getMyBookings } from '../services/bookingService'
import { getMyEnquiries } from '../services/packageService'
import { formatDate, formatDateTime, formatPrice, humanise } from '../utils/format'
import { getPackages } from '../services/packageService'
import PackageCard from '../components/PackageCard'

const listFrom = (response) => {
  const data = response?.data
  if (Array.isArray(data)) return data
  return data?.results ?? []
}

function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [bookings, setBookings] = useState([])
  const [enquiries, setEnquiries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sectionErrors, setSectionErrors] = useState([])
  const [recommendedPackages, setRecommendedPackages] = useState([])
  const [packagesLoading, setPackagesLoading] = useState(true)

  const loadDashboard = async () => {
    setLoading(true)
    setError('')
    setSectionErrors([])

    const results = await Promise.allSettled([
      getCustomerDashboard(),
      getMyBookings({ page: 1 }),
      getMyEnquiries({ page: 1 }),
    ])

    if (results[0].status === 'fulfilled') {
      setStats(results[0].value)
    } else {
      console.error('Customer dashboard statistics failed:', results[0].reason)
      setError('Unable to load your travel summary. Please try again.')
    }

    const errors = []
    if (results[1].status === 'fulfilled') setBookings(listFrom(results[1].value))
    else { setBookings([]); errors.push('bookings') }
    if (results[2].status === 'fulfilled') setEnquiries(listFrom(results[2].value))
    else { setEnquiries([]); errors.push('enquiries') }
    setSectionErrors(errors)
    setLoading(false)
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  useEffect(() => {
    let active = true

    const loadRecommendedPackages = async () => {
      try {
        const response = await getPackages({ page: 1 })
        const data = response.data

        const items = Array.isArray(data)
          ? data
          : data?.results ?? []

        const availablePackages = items.filter(
          (pkg) => pkg.publication_status === 'published'
            && pkg.group_type !== 'student_group'
        )

        if (active) {
          setRecommendedPackages(availablePackages.slice(0, 3))
        }
      } catch (err) {
        console.error('Unable to load recommended packages:', err)
      } finally {
        if (active) setPackagesLoading(false)
      }
    }

    loadRecommendedPackages()

    return () => {
      active = false
    }
  }, [])

  const upcomingBooking = useMemo(() => {
    const now = new Date()
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    return bookings
      .filter((booking) => booking.booking_status === 'confirmed' && booking.departure_start_date >= today)
      .sort((a, b) => a.departure_start_date.localeCompare(b.departure_start_date))[0]
  }, [bookings])

  const cards = [
    { icon: '🧳', label: 'Total Bookings', value: stats?.total_bookings ?? 0, note: 'Your trip reservations', to: '/my-bookings', tone: 'green' },
    { icon: '🗺️', label: 'Upcoming Trips', value: stats?.upcoming_trips ?? 0, note: 'Confirmed journeys ahead', to: '/my-bookings?upcoming=true', tone: 'gold' },
    { icon: '⏳', label: 'Pending Bookings', value: stats?.pending_bookings ?? 0, note: 'Waiting for confirmation', to: '/my-bookings?status=pending', tone: 'blue' },
    { icon: '🧭', label: 'Guide Bookings', value: stats?.total_guide_bookings ?? 0, note: 'Your local guide reservations', to: '/my-guide-bookings', tone: 'green' },
    { icon: '✉️', label: 'My Enquiries', value: stats?.total_enquiries ?? 0, note: 'Questions about your trips', to: '/my-enquiries', tone: 'blue' },
  ]

  return (
    <div className="app customer-dashboard-page">
      <Navbar />
      <main className="dashboard customer-dashboard">
        <section className="customer-dashboard-welcome">
          <div>
            <p className="section-label">YOUR TRAVEL SPACE</p>
            <h1>Welcome back, {user?.first_name || user?.username || 'traveller'}!</h1>
            <p>Your journeys, bookings and favourite places — all in one place.</p>
          </div>
          <Link to="/packages" className="customer-explore-button">Explore trips <span aria-hidden="true">→</span></Link>
        </section>

        <section className="dashboard-section customer-stats-section">
          <div className="dashboard-section-heading customer-section-heading">
            <div><p className="section-label">AT A GLANCE</p><h2>Your Travel Summary</h2></div>
            <button type="button" className="customer-refresh-button" onClick={loadDashboard} disabled={loading}>
              <span aria-hidden="true">↻</span> Refresh
            </button>
          </div>

          {loading && <p className="empty-message">Loading your travel summary...</p>}
          {error && <div className="error-message">{error}<br /><button type="button" className="dashboard-retry-button" onClick={loadDashboard}>Try Again</button></div>}
          {!loading && !error && stats && (
            <div className="customer-stat-grid">
              {cards.map((card) => (
                <Link to={card.to} className={`customer-stat-card customer-stat-${card.tone}`} key={card.label}>
                  <span className="customer-stat-icon" aria-hidden="true">{card.icon}</span>
                  <span className="customer-stat-content">
                    <strong>{card.value}</strong>
                    <span className="customer-stat-label">{card.label}</span>
                    <small>{card.note}</small>
                  </span>
                  <span className="customer-stat-arrow" aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="customer-dashboard-content-grid">
          <div className="customer-dashboard-panel customer-next-trip-panel">
            <div className="customer-panel-heading">
              <div><p className="section-label">LOOKING AHEAD</p><h2>Your Next Trip</h2></div>
              <Link to="/my-bookings?upcoming=true">View all</Link>
            </div>
            {loading ? <p className="empty-message">Loading your trips...</p> : upcomingBooking ? (
              <Link to={`/my-bookings/${upcomingBooking.id}`} className="customer-next-trip-card">
                <div className="customer-next-trip-art"><span>✦</span><small>YOUR NEXT ADVENTURE</small></div>
                <div className="customer-next-trip-details">
                  <StatusBadge status={upcomingBooking.booking_status} />
                  <h3>{upcomingBooking.package_name}</h3>
                  <p>{formatDate(upcomingBooking.departure_start_date)} – {formatDate(upcomingBooking.departure_end_date)}</p>
                  <span>{upcomingBooking.number_of_travellers} {upcomingBooking.number_of_travellers === 1 ? 'traveller' : 'travellers'} · {formatPrice(upcomingBooking.total_amount)}</span>
                </div>
              </Link>
            ) : (
              <div className="customer-empty-panel"><span>🏞️</span><h3>No upcoming trips yet</h3><p>Your confirmed trips will appear here.</p><Link to="/packages">Find your next trip</Link></div>
            )}
          </div>

          <div className="customer-dashboard-panel">
            <div className="customer-panel-heading"><div><p className="section-label">YOUR ACTIVITY</p><h2>Recent Bookings</h2></div><Link to="/my-bookings">View all</Link></div>
            {loading ? <p className="empty-message">Loading bookings...</p> : bookings.length ? (
              <div className="customer-recent-list">
                {bookings.slice(0, 4).map((booking) => (
                  <Link to={`/my-bookings/${booking.id}`} className="customer-recent-item" key={booking.id}>
                    <span className="customer-recent-icon">🧳</span>
                    <span className="customer-recent-main"><strong>{booking.package_name}</strong><small>{formatDate(booking.departure_start_date)}</small></span>
                    <StatusBadge status={booking.booking_status} />
                  </Link>
                ))}
              </div>
            ) : <div className="customer-empty-inline">No bookings yet. <Link to="/packages">Browse packages</Link>.</div>}
          </div>


          <div className="customer-dashboard-panel">
            <div className="customer-panel-heading"><div><p className="section-label">STAY CONNECTED</p><h2>Recent Enquiries</h2></div><Link to="/my-enquiries">View all</Link></div>
            {loading ? <p className="empty-message">Loading enquiries...</p> : enquiries.length ? (
              <div className="customer-enquiry-list">
                {enquiries.slice(0, 3).map((enquiry) => (
                  <div className="customer-enquiry-item" key={enquiry.id}>
                    <div><strong>{enquiry.subject}</strong><small>{enquiry.package_name} · {formatDateTime(enquiry.created_at)}</small></div>
                    <span className={`customer-enquiry-status status-${enquiry.status}`}>{humanise(enquiry.status)}</span>
                  </div>
                ))}
              </div>
            ) : <div className="customer-empty-inline">No enquiries yet. You can ask questions from any <Link to="/packages">package page</Link>.</div>}
          </div>
        </section>

      <section className="customer-recommended-packages">
        <div className="customer-panel-heading">
          <div>
            <p className="section-label">FIND YOUR NEXT ADVENTURE</p>
            <h2>Recommended Packages</h2>
          </div>

          <Link to="/packages">View all →</Link>
        </div>

        {packagesLoading ? (
          <p className="empty-message">Loading packages...</p>
        ) : recommendedPackages.length ? (
          <div className="customer-recommended-grid">
            {recommendedPackages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        ) : (
          <p className="empty-message">
            No packages available at the moment.
          </p>
        )}
      </section>
        {sectionErrors.length > 0 && <p className="customer-section-warning">Some dashboard activity could not be loaded ({sectionErrors.join(', ')}). You can still open the corresponding pages from the links above.</p>}

        <section className="customer-dashboard-footer-cta">
          <div><p className="section-label">YOUR NEXT STORY STARTS HERE</p><h2>There is always somewhere new to explore.</h2><p>Find hidden landscapes, local cultures and memorable journeys across North East India.</p></div>
          <div className="customer-cta-actions"><Link to="/packages">Explore packages</Link><Link to="/guides">Meet local guides</Link></div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default Dashboard
