import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import BookingTabs from '../components/BookingTabs'
import Footer from '../components/Footer'
import Pagination from '../components/Pagination'
import StatusBadge from '../components/StatusBadge'
import { getMyBookings } from '../services/bookingService'
import {
  TRAVELLER_TYPE_LABELS,
  VEHICLE_LABELS,
  formatDate,
  formatPrice,
} from '../utils/format'

const PAGE_SIZE = 5

function MyBookings() {
  const { user } = useAuth()
  const isTeacher = user?.role === 'teacher'
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const statusFilter = searchParams.get('status') || ''
  const upcomingFilter = searchParams.get('upcoming') === 'true'

  const [bookings, setBookings] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const load = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await getMyBookings({ page, ...(statusFilter ? { status: statusFilter } : {}), ...(upcomingFilter ? { upcoming: 'true' } : {}) })

        if (active) {
          setBookings(response.data.results ?? [])
          setTotalCount(response.data.count ?? 0)
        }
      } catch (err) {
        console.error('Unable to load bookings:', err)

        if (active) setError('Unable to load your bookings. Please try again.')
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [page, statusFilter, upcomingFilter])

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page pk-narrow">
        <div className="pk-title-row"><div><h1>{isTeacher ? 'My Student Trip Bookings' : 'My bookings'}</h1>{(statusFilter || upcomingFilter) && <p className="pk-muted">Showing {upcomingFilter ? 'upcoming confirmed trips' : `${statusFilter.replace('_', ' ')} bookings`}</p>}</div>{(statusFilter || upcomingFilter) && <Link to="/my-bookings" className="pk-link">Clear filter</Link>}</div>

        <BookingTabs active="trips" showGuides={!isTeacher} />

        {location.state?.message && (
          <div className="form-success" role="status">
            {location.state.message}
          </div>
        )}

        {error ? (
          <p className="error-message">{error}</p>
        ) : loading ? (
          <p className="empty-message">Loading your bookings...</p>
        ) : bookings.length === 0 ? (
          <div className="empty-state">
            <h3>No bookings yet</h3>
            <p>When you book a trip, it will appear here.</p>

            <Link to={isTeacher ? '/teacher/student-trips' : '/packages'} className="pk-button">
              {isTeacher ? 'Explore student trips' : 'Browse packages'}
            </Link>
          </div>
        ) : (
          <>
            <ul className="pk-list">
              {bookings.map((booking) => (
                <li key={booking.id}>
                  <Link to={`/my-bookings/${booking.id}`} className="pk-list-item">
                    <div>
                      <h3>{booking.package_name}</h3>

                      <p>
                        {formatDate(booking.departure_start_date)} -{' '}
                        {formatDate(booking.departure_end_date)}
                      </p>

                      <p className="pk-muted">
                        {booking.number_of_travellers}{' '}
                        {booking.number_of_travellers === 1 ? 'traveller' : 'travellers'}
                        {booking.traveller_type
                          ? ` · ${TRAVELLER_TYPE_LABELS[booking.traveller_type]}`
                          : ''}
                        {booking.vehicle ? ` · ${VEHICLE_LABELS[booking.vehicle]}` : ''}
                      </p>
                    </div>

                    <div className="pk-list-side">
                      <StatusBadge status={booking.booking_status} />
                      <strong>{formatPrice(booking.total_amount)}</strong>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            <Pagination
              page={page}
              totalCount={totalCount}
              pageSize={PAGE_SIZE}
              onChange={setPage}
            />
          </>
        )}
      </main>

      <Footer />
    </div>
  )
}

export default MyBookings
