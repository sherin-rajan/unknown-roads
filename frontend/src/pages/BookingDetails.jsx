import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import StatusBadge from '../components/StatusBadge'
import {
  cancelBooking,
  completeDemoPayment,
  getBooking,
  uploadProof,
  viewProof,
} from '../services/bookingService'
import { getPackageById } from '../services/packageService'
import {
  STATUS_LABELS,
  TRAVELLER_TYPE_LABELS,
  VEHICLE_LABELS,
  extractError,
  formatDate,
  formatDateTime,
  formatPrice,
  formatTime,
  timeLeftText,
} from '../utils/format'
import useNow from '../utils/useNow'
import { createReview, getMyReviews } from '../services/reviewService'

const STATUS_HELP = {
  pending:
    'Your booking is waiting for approval. We usually reply within a day.',
  awaiting_payment:
    'Your booking is waiting for payment. Complete the demo payment to confirm your place. Your place is held until the time shown below.',
  confirmed: 'You are all set. We look forward to travelling with you.',
  rejected: 'Sorry, we could not accept this booking.',
  cancelled: 'This booking has been cancelled.',
  expired: 'This booking expired because it was not completed in time.',
  completed: 'This trip is complete. We hope you enjoyed it.',
}

function BookingDetails() {
  const { id } = useParams()
  const location = useLocation()
  const now = useNow()

  const [booking, setBooking] = useState(null)
  const [pkg, setPkg] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [message, setMessage] = useState(location.state?.message || '')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [paymentBusy, setPaymentBusy] = useState(false)
  const [file, setFile] = useState([])
  const [myReview, setMyReview] = useState(null)
  const [reviewRating, setReviewRating] = useState('5')
  const [reviewFeedback, setReviewFeedback] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)

  const loadBooking = useCallback(async () => {
    try {
      const response = await getBooking(id)
      setBooking(response.data)
      setError('')
      try {
        const reviews = await getMyReviews()
        setMyReview(reviews.find((item) => item.booking === response.data.id) || null)
      } catch (reviewError) {
        console.error('Unable to load your review:', reviewError)
      }

      // Meeting details come from the package. They are nice to have.
      try {
        const packageResponse = await getPackageById(response.data.package)
        setPkg(packageResponse.data)
      } catch (packageError) {
        console.error('Unable to load the package details:', packageError)
      }
    } catch (err) {
      console.error('Unable to load the booking:', err)

      setError(
        err.response?.status === 404
          ? 'This booking could not be found.'
          : 'Unable to load this booking. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadBooking()
  }, [loadBooking])

  const handleCancel = async () => {
    if (!window.confirm('Cancel this booking? This cannot be undone.')) return

    setBusy(true)
    setActionError('')

    try {
      await cancelBooking(id)
      setMessage('Your booking has been cancelled.')
      await loadBooking()
    } catch (err) {
      setActionError(extractError(err, 'We could not cancel this booking.'))
    } finally {
      setBusy(false)
    }
  }

  const handleUpload = async (event) => {
    event.preventDefault()

    if (!file) {
      setActionError('Choose a file first.')
      return
    }

    setBusy(true)
    setActionError('')

    try {
      await uploadProof(id, file)
      setFile(null)
      setMessage('Your authorisation letter was uploaded.')
      await loadBooking()
    } catch (err) {
      setActionError(extractError(err, 'We could not upload the file.'))
    } finally {
      setBusy(false)
    }
  }

  const handleDemoPayment = async () => {
    if (!window.confirm('Complete this demo payment? No real money will be charged.')) return

    setPaymentBusy(true)
    setActionError('')

    try {
      await completeDemoPayment(id)
      setMessage('Demo payment successful. Your booking is confirmed.')
      await loadBooking()
    } catch (err) {
      setActionError(extractError(err, 'Demo payment could not be completed.'))
    } finally {
      setPaymentBusy(false)
    }
  }

  const handleReviewSubmit = async (event) => {
    event.preventDefault()
    setReviewBusy(true)
    setActionError('')
    try {
      const formData = new FormData()
      formData.append('booking', booking.id)
      formData.append('rating', reviewRating)
      formData.append('feedback', reviewFeedback)
      file.forEach((photo) => formData.append('images', photo))
      const created = await createReview(formData)
      setMyReview(created)
      setMessage('Your review has been submitted successfully.')
      setReviewFeedback('')
      setFile([])
    } catch (err) {
      setActionError(extractError(err, 'Unable to submit your review.'))
    } finally {
      setReviewBusy(false)
    }
  }

  const handleViewProof = async () => {
    setActionError('')

    try {
      await viewProof(id)
    } catch (err) {
      setActionError(extractError(err, 'We could not open the file.'))
    }
  }

  if (loading) {
    return (
      <div className="app">
        <Navbar />
        <p className="empty-message">Loading booking...</p>
      </div>
    )
  }

  if (error || !booking) {
    return (
      <div className="app">
        <Navbar />

        <main className="pk-page pk-center">
          <h2>Something went wrong</h2>
          <p>{error}</p>

          <Link to="/my-bookings" className="pk-link">
            ← Back to my bookings
          </Link>
        </main>
      </div>
    )
  }

  const status = booking.booking_status
  const isStudentBooking =
    booking.group_type === 'student_group' || Boolean(booking.institution_name)
  const holdText =
    booking.reservation_expires_at &&
    ['pending', 'awaiting_payment'].includes(status)
      ? timeLeftText(booking.reservation_expires_at, now)
      : ''

  const departure = pkg?.departures?.find(
    (item) => item.id === booking.departure
  )

  const history = [...(booking.status_history || [])].reverse()
  const canChangeLetter = status === 'pending' 
  const stillActive = ['pending', 'awaiting_payment', 'confirmed'].includes(status)

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page pk-narrow">
        <Link to="/my-bookings" className="pk-back-dark">
          ← My bookings
        </Link>

        <header className="pk-booking-header">
          <div>
            <h1>{booking.package_name}</h1>
            <p className="pk-muted">Reference: {booking.booking_reference}</p>
          </div>

          <StatusBadge
            status={status}
            label={isStudentBooking && status === 'pending' ? 'Checking letter' : undefined}
          />
        </header>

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

        <section className="pk-block">
          <p>
            {isStudentBooking && status === 'pending'
              ? 'Your institution authorisation letter is being checked for authenticity by the Unknown Roads team.'
              : isStudentBooking && status === 'awaiting_payment'
                ? 'Your institution authorisation letter has been approved. Complete the demo payment to confirm your student trip booking.'
                : STATUS_HELP[status] || STATUS_LABELS[status]}
          </p>

          {status === 'awaiting_payment' && !booking.demo_payment_completed && (
            <div className="pk-payment-action">
              <p><strong>Payment is ready.</strong> This is a demo payment for your project presentation; no real money will be charged.</p>
              <button
                type="button"
                className="pk-button"
                onClick={handleDemoPayment}
                disabled={paymentBusy || busy}
              >
                {paymentBusy ? 'Processing demo payment...' : 'Pay Now'}
              </button>
            </div>
          )}

          {booking.demo_payment_completed && (
            <div className="form-success">
              Demo payment completed. Reference: {booking.demo_payment_reference}
            </div>
          )}

          {holdText && (
            <p className="pk-hold">
              {status === 'pending' ? 'Approval window' : 'Your place is held'}:{' '}
              <strong>{holdText}</strong>
            </p>
          )}
        </section>

        <section className="pk-block">
          <h2>Trip details</h2>

          <dl className="pk-info">
            <dt>Dates</dt>
            <dd>
              {formatDate(booking.departure_start_date)} -{' '}
              {formatDate(booking.departure_end_date)}
            </dd>

            {booking.traveller_type && (
              <>
                <dt>Travelling as</dt>
                <dd>{TRAVELLER_TYPE_LABELS[booking.traveller_type]}</dd>
              </>
            )}

            {booking.vehicle && (
              <>
                <dt>Vehicle</dt>
                <dd>{VEHICLE_LABELS[booking.vehicle]}</dd>
              </>
            )}

            <dt>Travellers</dt>
            <dd>{booking.number_of_travellers}</dd>

            <dt>Total</dt>
            <dd>
              <strong>{formatPrice(booking.total_amount)}</strong>
            </dd>

            {booking.demo_payment_completed && (
              <>
                <dt>Payment</dt>
                <dd>Demo payment completed</dd>
                <dt>Payment reference</dt>
                <dd>{booking.demo_payment_reference}</dd>
              </>
            )}

            {isStudentBooking && (
              <>
                <dt>School or college</dt>
                <dd>{booking.institution_name}</dd>
              </>
            )}

            {pkg?.start_point && (
              <>
                <dt>Meeting point</dt>
                <dd>
                  {pkg.start_point.name}, {pkg.start_point.city}
                  {pkg.start_point.notes && <span>{pkg.start_point.notes}</span>}
                </dd>
              </>
            )}

            {departure?.pickup_time && (
              <>
                <dt>Pickup time</dt>
                <dd>{formatTime(departure.pickup_time)}</dd>
              </>
            )}

            {pkg?.icebreaker_enabled && (
              <>
                <dt>Icebreaker meetup</dt>
                <dd>
                  {pkg.icebreaker_minutes} minutes before the trip starts
                  {departure?.icebreaker_venue
                    ? `, at ${departure.icebreaker_venue}`
                    : ''}
                </dd>
              </>
            )}
          </dl>
        </section>

        <section className="pk-block">
          <h2>Travellers</h2>

          <ul className="pk-plain-list">
            {booking.travellers.map((traveller, index) => (
              <li key={index}>
                {traveller.full_name}
                {traveller.age ? `, ${traveller.age}` : ''}
                {traveller.role ? ` (${traveller.role})` : ''}
              </li>
            ))}
          </ul>
        </section>

        {isStudentBooking && (
          <section className="pk-block">
            <h2>Authorisation letter</h2>

            <p>
              Your school or college authorisation letter is checked by the Unknown Roads team before the booking can move to payment. Upload a PDF, JPG or PNG (5 MB at most).
            </p>

            {booking.has_proof && (
              <p>
                Letter uploaded.{' '}
                <button
                  type="button"
                  className="pk-link-button"
                  onClick={handleViewProof}
                >
                  View letter
                </button>
              </p>
            )}

            {canChangeLetter && (
              <form className="pk-upload" onSubmit={handleUpload}>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(event) => setFile(event.target.files[0] || null)}
                  aria-label="Authorisation letter"
                />

                <button type="submit" className="pk-button" disabled={busy}>
                  {booking.has_proof ? 'Replace letter' : 'Upload letter'}
                </button>
              </form>
            )}
          </section>
        )}

        {stillActive && (
          <section className="pk-block">
            <h2>Cancellation</h2>

            {booking.can_cancel ? (
              <>
                <p>
                  You can cancel free of charge until{' '}
                  <strong>{formatDate(booking.cancellation_deadline)}</strong>.
                </p>

                <button
                  type="button"
                  className="pk-button pk-button-danger"
                  onClick={handleCancel}
                  disabled={busy}
                >
                  Cancel this booking
                </button>
              </>
            ) : (
              <p>
                The cancellation deadline (
                {formatDate(booking.cancellation_deadline)}) has passed. If you
                need help, please{' '}
                <Link to={`/packages/${booking.package}#enquiry`} className="pk-link">
                  send us a question
                </Link>
                .
              </p>
            )}
          </section>
        )}

        {(booking.can_review || myReview || booking.has_review) && (
          <section className="pk-block">
            <h2>Your package review</h2>
            {myReview ? (
              <div className="form-success">
                <strong>Your review has been submitted.</strong>
                <p>{'★'.repeat(myReview.rating)}{'☆'.repeat(5 - myReview.rating)} · {myReview.feedback}</p>
                <p>Your review is visible on the package page. The manager may select it for the homepage or hide it if it violates the review guidelines.</p>
                {myReview.photos?.length > 0 && <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>{myReview.photos.map(photo => <img key={photo.id} src={photo.image} alt="Review" style={{width:88,height:88,objectFit:'cover',borderRadius:8}} />)}</div>}
                <Link className="pk-link" to="/my-reviews">View all my reviews</Link>
              </div>
            ) : booking.can_review ? (
              <form className="pk-form" onSubmit={handleReviewSubmit}>
                <p>Your arrival has been recorded. Share your experience with other travellers.</p>
                <label>Rating
                  <select value={reviewRating} onChange={(event) => setReviewRating(event.target.value)}>
                    {[5,4,3,2,1].map(value => <option key={value} value={value}>{value} star{value > 1 ? 's' : ''}</option>)}
                  </select>
                </label>
                <label>Your experience
                  <textarea required minLength={5} rows={4} value={reviewFeedback} onChange={(event) => setReviewFeedback(event.target.value)} placeholder="Tell us about your trip..." />
                </label>
                <label>Photos (maximum 5, 5 MB each)
                  <input type="file" accept="image/*" multiple onChange={(event) => setFile(Array.from(event.target.files || []).slice(0,5))} />
                </label>
                {file.length > 0 && <p>{file.length} photo(s) selected.</p>}
                <button type="submit" className="pk-button" disabled={reviewBusy}>{reviewBusy ? 'Submitting...' : 'Submit review'}</button>
              </form>
            ) : (
              <p>Your review will be available after the manager confirms a traveller's arrival.</p>
            )}
          </section>
        )}

        {history.length > 0 && (
          <section className="pk-block">
            <h2>Progress</h2>

            <ol className="pk-history">
              {history.map((entry) => (
                <li key={entry.id}>
                  <strong>{STATUS_LABELS[entry.new_status] || entry.new_status}</strong>
                  <span>{formatDateTime(entry.changed_at)}</span>
                  {entry.note && <small>{entry.note}</small>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>

      <Footer />
    </div>
  )
}

export default BookingDetails
