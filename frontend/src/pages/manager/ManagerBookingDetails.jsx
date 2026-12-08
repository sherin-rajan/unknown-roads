import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import {
  getManagerBooking,
  getManagerBookingProof,
  updateManagerBookingStatus,
  updateTravellerAttendance,
} from '../../services/managerService'

function ManagerBookingDetails() {
  const { id } = useParams()
  const [booking, setBooking] = useState(null)
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attendanceBusy, setAttendanceBusy] = useState(null)

  const load = () =>
    getManagerBooking(id)
      .then((response) => {
        setBooking(response)
        setStatus(response.booking_status)
      })
      .catch((err) => {
        setError(err.response?.data?.detail || 'Unable to load booking.')
      })
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [id])

  const isStudentTrip =
    booking?.group_type === 'student_group' || Boolean(booking?.institution_name)

  const studentTransitions = {
    pending: ['pending', 'awaiting_payment', 'rejected', 'cancelled'],
    awaiting_payment: ['awaiting_payment', 'cancelled'],
    confirmed: ['confirmed', 'cancelled', 'completed'],
    rejected: ['rejected'],
    cancelled: ['cancelled'],
    completed: ['completed'],
    expired: ['expired'],
  }

  const normalTransitions = {
    pending: ['pending', 'awaiting_payment', 'rejected', 'cancelled'],
    awaiting_payment: ['awaiting_payment', 'cancelled'],
    confirmed: ['confirmed', 'cancelled', 'completed'],
    rejected: ['rejected'],
    cancelled: ['cancelled'],
    completed: ['completed'],
    expired: ['expired'],
  }

  const statusOptions = isStudentTrip
    ? studentTransitions[booking?.booking_status] || [booking?.booking_status]
    : normalTransitions[booking?.booking_status] || [booking?.booking_status]

  const saveAttendance = async (traveller, nextStatus) => {
    setAttendanceBusy(traveller.id)
    setError('')
    try {
      await updateTravellerAttendance(id, traveller.id, nextStatus)
      await load()
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.attendance_status ||
          'Unable to update traveller attendance.'
      )
    } finally {
      setAttendanceBusy(null)
    }
  }

  const today = new Date()
  const localToday = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-')
  const attendanceCanBeRecorded =
    booking?.booking_status === 'confirmed' &&
    booking?.departure_start_date &&
    booking.departure_start_date <= localToday

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await updateManagerBookingStatus(id, status)
      await load()
    } catch (err) {
      setError(
        err.response?.data?.booking_status?.[0] ||
          err.response?.data?.detail ||
          'Unable to update booking status.'
      )
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <div className="app"><Navbar /><main className="manager-page"><p>Loading booking...</p></main></div>
  }

  if (!booking) {
    return <div className="app"><Navbar /><main className="manager-page"><p className="manager-error">{error || 'Booking not found.'}</p><Link to="/manager/bookings">Back to bookings</Link></main></div>
  }

  return (
    <div className="app">
      <Navbar />
      <main className="manager-page">
        <Link className="manager-back-link" to="/manager/bookings">← Back to Bookings</Link>

        <div className="manager-page-heading">
          <div>
            <p className="section-label">BOOKING DETAILS</p>
            <h1>{booking.booking_reference}</h1>
            <p>{booking.package_name}</p>
          </div>
          <span className={`manager-status ${booking.booking_status}`}>
            {isStudentTrip && booking.booking_status === 'pending'
              ? 'checking letter'
              : booking.booking_status.replace('_', ' ')}
          </span>
        </div>

        {error && <p className="manager-error">{error}</p>}

        {isStudentTrip && (
          <section className="manager-detail-section">
            <h2>Institution authorisation verification</h2>
            <p>
              Check that the uploaded letter is genuine and belongs to the
              institution shown below. Approve the booking only after checking
              the document. Approval moves it to payment; it does not confirm
              the booking.
            </p>
            {booking.has_proof ? (
              <button
                className="manager-secondary-button"
                type="button"
                onClick={() => getManagerBookingProof(id)}
              >
                View authorisation letter
              </button>
            ) : (
              <p className="manager-error">No authorisation letter has been uploaded yet.</p>
            )}
            {booking.demo_payment_completed && (
              <p>
                Demo payment completed · {booking.demo_payment_reference}
              </p>
            )}
          </section>
        )}

        <section className="manager-detail-grid">
          <div><small>Account</small><p>{booking.customer_username} ({booking.customer_email})</p></div>
          <div><small>Departure</small><p>{booking.departure_start_date} to {booking.departure_end_date}</p></div>
          <div><small>Traveller type</small><p>{booking.traveller_type || '—'}</p></div>
          <div><small>Number of travellers</small><p>{booking.number_of_travellers}</p></div>
          <div><small>Vehicle</small><p>{booking.vehicle || '—'}</p></div>
          <div><small>Price</small><p>₹{booking.total_amount}</p></div>
          <div><small>Institution</small><p>{booking.institution_name || '—'}</p></div>
          <div><small>Booked at</small><p>{new Date(booking.booked_at).toLocaleString()}</p></div>
        </section>

        <section className="manager-detail-section">
          <h2>Travellers</h2>
          {(booking.travellers || []).length ? (
            <>
            <p>Tick each traveller after confirming that they have arrived. Unchecked travellers remain not marked; use No-show only after confirming they did not arrive.</p>
            <div className="manager-table-wrap">
              <table className="manager-table">
                <thead><tr><th>Name</th><th>Age</th><th>Type</th><th>Guardian</th><th>Attendance</th><th>Action</th></tr></thead>
                <tbody>
                  {booking.travellers.map((traveller) => (
                    <tr key={traveller.id}>
                      <td>{traveller.full_name}</td>
                      <td>{traveller.age ?? '—'}</td>
                      <td>{traveller.role || '—'}</td>
                      <td>{traveller.guardian_name || '—'}</td>
                      <td>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <input
                            type="checkbox"
                            checked={traveller.attendance_status === 'arrived'}
                            disabled={!attendanceCanBeRecorded || attendanceBusy === traveller.id}
                            onChange={(event) => saveAttendance(traveller, event.target.checked ? 'arrived' : 'not_marked')}
                          />
                          {traveller.attendance_status === 'arrived' ? 'Arrived' : traveller.attendance_status === 'no_show' ? 'No-show' : 'Not marked'}
                        </label>
                        {traveller.attendance_marked_at && <small>{new Date(traveller.attendance_marked_at).toLocaleString()}</small>}
                      </td>
                      <td>
                        {attendanceCanBeRecorded && traveller.attendance_status !== 'no_show' && (
                          <button type="button" className="manager-secondary-button" disabled={attendanceBusy === traveller.id} onClick={() => saveAttendance(traveller, 'no_show')}>Mark no-show</button>
                        )}
                        {attendanceCanBeRecorded && traveller.attendance_status === 'no_show' && (
                          <button type="button" className="manager-secondary-button" disabled={attendanceBusy === traveller.id} onClick={() => saveAttendance(traveller, 'not_marked')}>Undo no-show</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!attendanceCanBeRecorded && <p className="manager-help-text">Attendance can be recorded only for confirmed bookings on or after the departure start date.</p>}
            </>
          ) : <p>No traveller details available.</p>}
        </section>

        <section className="manager-detail-section">
          <h2>{isStudentTrip ? 'Review institution letter' : 'Booking status'}</h2>
          {isStudentTrip && booking.booking_status === 'pending' && (
            <p>Choose Approve to send the booking to payment, or Reject if the letter cannot be verified.</p>
          )}
          {isStudentTrip && booking.booking_status === 'awaiting_payment' && (
            <p>The institution letter has been approved. The teacher must complete demo payment. You cannot confirm payment manually.</p>
          )}
          {!isStudentTrip && booking.booking_status === 'awaiting_payment' && (
            <p>The customer can complete demo payment directly. The booking will be confirmed automatically after successful payment. You cannot confirm it manually.</p>
          )}
          <div className="manager-status-update">
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {option === 'awaiting_payment' ? 'Approve – waiting for payment' : option.replace('_', ' ')}
                </option>
              ))}
            </select>
            <button
              className="manager-primary-button"
              disabled={busy || status === booking.booking_status}
              onClick={save}
            >
              {busy ? 'Updating...' : status === 'awaiting_payment' ? 'Approve booking' : 'Update Status'}
            </button>
          </div>

          <h3>Status History</h3>
          {(booking.status_history || []).map((entry) => (
            <p key={entry.id}>
              {entry.old_status || 'Submitted'} → {entry.new_status} · {new Date(entry.changed_at).toLocaleString()}
              {entry.note ? ` · ${entry.note}` : ''}
            </p>
          ))}
        </section>
      </main>
    </div>
  )
}

export default ManagerBookingDetails
