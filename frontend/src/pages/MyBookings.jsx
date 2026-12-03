import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Navbar from '../components/Navbar'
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
  const location = useLocation()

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
        const response = await getMyBookings({ page })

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
  }, [page])

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page pk-narrow">
        <h1>My bookings</h1>

        <BookingTabs active="trips" />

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

            <Link to="/packages" className="pk-button">
              Browse packages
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
