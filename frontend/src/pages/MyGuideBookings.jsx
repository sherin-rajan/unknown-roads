import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import BookingTabs from '../components/BookingTabs'
import GuideAvatar from '../components/GuideAvatar'
import Pagination from '../components/Pagination'
import StatusBadge from '../components/StatusBadge'
import {
  cancelGuideBooking,
  getMyGuideBookings,
} from '../services/guideService'
import {
  extractError,
  formatDate,
  formatPrice,
  timeLeftText,
} from '../utils/format'
import useNow from '../utils/useNow'

const PAGE_SIZE = 5

function MyGuideBookings() {
  const location = useLocation()
  const now = useNow()

  const [bookings, setBookings] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState(location.state?.message || '')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await getMyGuideBookings({ page })
      setBookings(response.data.results ?? [])
      setTotalCount(response.data.count ?? 0)
    } catch (err) {
      console.error('Unable to load guide bookings:', err)
      setError('Unable to load your guide bookings. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    load()
  }, [load])

  const handleCancel = async (booking) => {
    if (!window.confirm('Cancel this guide booking?')) return

    setBusyId(booking.id)
    setActionError('')

    try {
      await cancelGuideBooking(booking.id)
      setMessage('Your guide booking has been cancelled.')
      await load()
    } catch (err) {
      setActionError(extractError(err, 'We could not cancel this booking.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page pk-narrow">
        <h1>My bookings</h1>

        <BookingTabs active="guides" />

        {message && (
          <div className="form-success" role="status">
            {message}
          </div>
        )}

        {actionError && (
          <div className="form-error" role="alert">
            {actionError}
          </div>
        )}

        {error ? (
          <p className="error-message">{error}</p>
        ) : loading ? (
          <p className="empty-message">Loading your guide bookings...</p>
        ) : bookings.length === 0 ? (
          <div className="empty-state">
            <h3>No guide bookings yet</h3>
            <p>Travelling on your own? A local guide can make the trip.</p>

            <Link to="/guides" className="pk-button">
              Meet our guides
            </Link>
          </div>
        ) : (
          <>
            <ul className="pk-list">
              {bookings.map((booking) => {
                const hold =
                  booking.booking_status === 'pending'
                    ? timeLeftText(booking.reservation_expires_at, now)
                    : ''

                return (
                  <li key={booking.id} className="pk-list-item pk-guide-booking">
                    <GuideAvatar
                      guide={{
                        name: booking.guide_name,
                        photo: booking.guide_photo,
                      }}
                      size="medium"
                    />

                    <div className="pk-guide-booking-body">
                      <h3>
                        <Link to={`/guides/${booking.guide}`} className="pk-link">
                          {booking.guide_name}
                        </Link>{' '}
                        in {booking.destination_name}
                      </h3>

                      <p>
                        {formatDate(booking.start_date)} -{' '}
                        {formatDate(booking.end_date)} · {booking.days}{' '}
                        {booking.days === 1 ? 'day' : 'days'} ·{' '}
                        {booking.number_of_people}{' '}
                        {booking.number_of_people === 1 ? 'person' : 'people'}
                      </p>

                      {hold && (
                        <p className="pk-hold">
                          Waiting for our confirmation: <strong>{hold}</strong>
                        </p>
                      )}

                      {booking.can_cancel && (
                        <button
                          type="button"
                          className="pk-link-button"
                          disabled={busyId === booking.id}
                          onClick={() => handleCancel(booking)}
                        >
                          Cancel booking
                        </button>
                      )}

                      {booking.booking_status === 'confirmed' && !booking.can_cancel && (
                        <p className="pk-muted">
                          The free cancellation period has ended. Please
                          contact us for changes.
                        </p>
                      )}
                    </div>

                    <div className="pk-list-side">
                      <StatusBadge status={booking.booking_status} />
                      <strong>{formatPrice(booking.total_amount)}</strong>
                    </div>
                  </li>
                )
              })}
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

export default MyGuideBookings
