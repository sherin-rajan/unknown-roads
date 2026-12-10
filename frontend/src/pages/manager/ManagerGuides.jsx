import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import Navbar from '../../components/Navbar'

import {
  deleteManagerGuide,
  getDestinationsForManager,
  getManagerGuideBookings,
  getManagerGuides,
  saveManagerGuide,
  updateManagerGuideBookingStatus
} from '../../services/managerService'


const empty = {
  name: '',
  bio: '',
  languages: '',
  years_experience: 0,
  daily_rate: '',
  is_verified: false,
  is_active: true,
  destination_ids: []
}


function ManagerGuides() {
  const [searchParams] = useSearchParams()

  const [tab, setTab] = useState(
    searchParams.get('tab') === 'bookings' ? 'bookings' : 'guides'
  )

  const [guides, setGuides] = useState([])
  const [bookings, setBookings] = useState([])
  const [dests, setDests] = useState([])

  const [form, setForm] = useState(empty)
  const [editing, setEditing] = useState(null)
  const [showForm, setShowForm] = useState(false)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')


  // Load guides, bookings and destinations
  const load = async () => {
    setLoading(true)

    try {
      const [guideData, bookingData, destinationData] = await Promise.all([
        getManagerGuides(),
        getManagerGuideBookings(),
        getDestinationsForManager()
      ])

      setGuides(guideData)
      setBookings(bookingData)
      setDests(destinationData)
    } catch (e) {
      setError(e.response?.data?.detail || 'Unable to load guide management data.')
    } finally {
      setLoading(false)
    }
  }


  useEffect(() => {
    load()
  }, [])


  // Open an empty form to add a guide
  const startAdd = () => {
    setEditing(null)
    setForm(empty)
    setShowForm(true)
    setError('')
  }


  // Load existing guide details into the form
  const startEdit = (guide) => {
    setEditing(guide.id)

    setForm({
      ...guide,
      photo: null,
      destination_ids: (guide.destinations || []).map(d => d.id)
    })

    setShowForm(true)
    setError('')
  }


  // Handle form input changes
  const change = (e) => {
    const { name, value, type, checked } = e.target

    setForm(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }


  // Select or remove destinations
  const toggle = (id) => {
    setForm(prev => ({
      ...prev,
      destination_ids: prev.destination_ids.includes(id)
        ? prev.destination_ids.filter(x => x !== id)
        : [...prev.destination_ids, id]
    }))
  }


  // Save guide details
  const submit = async (e) => {
    e.preventDefault()

    setBusy(true)
    setError('')

    try {
      const data = new FormData()

      Object.entries(form).forEach(([key, value]) => {
        if (key === 'destination_ids') {
          value.forEach(id => data.append(key, id))
        } else if (value !== null && value !== undefined) {
          data.append(key, value)
        }
      })

      await saveManagerGuide(editing, data)

      setShowForm(false)
      await load()
    } catch (e) {
      const details = e.response?.data

      setError(
        typeof details === 'object'
          ? Object.entries(details)
              .map(([key, value]) =>
                `${key}: ${Array.isArray(value) ? value.join(', ') : value}`
              )
              .join(' | ')
          : 'Unable to save guide.'
      )
    } finally {
      setBusy(false)
    }
  }


  // Delete a guide
  const remove = async (guide) => {
    if (!window.confirm(`Delete guide ${guide.name}?`)) return

    try {
      await deleteManagerGuide(guide.id)
      await load()
    } catch (e) {
      setError(
        e.response?.data?.detail ||
        'This guide is already assigned to a departure or booking. Deactivate it instead.'
      )
    }
  }


  // Update guide booking status
  const setBookingStatus = async (booking, newStatus) => {
    try {
      await updateManagerGuideBookingStatus(booking.id, newStatus)
      await load()
    } catch (e) {
      setError(
        e.response?.data?.booking_status?.[0] ||
        e.response?.data?.detail ||
        'Unable to update guide booking.'
      )
    }
  }


  return (
    <div className="app">
      <Navbar />

      <main className="manager-page">

        <div className="manager-page-heading">
          <div>
            <p className="section-label">MANAGEMENT</p>
            <h1>Guide Management</h1>
            <p>Manage guide profiles and individual guide bookings.</p>
          </div>

          {tab === 'guides' && (
            <button
              className="manager-primary-button"
              onClick={startAdd}
            >
              + Add Guide
            </button>
          )}
        </div>


        {/* Guide and booking tabs */}
        <div className="manager-tabs">
          <button
            className={tab === 'guides' ? 'active' : ''}
            onClick={() => {
              setTab('guides')
              setShowForm(false)
            }}
          >
            Guides ({guides.length})
          </button>

          <button
            className={tab === 'bookings' ? 'active' : ''}
            onClick={() => {
              setTab('bookings')
              setShowForm(false)
            }}
          >
            Guide Bookings ({bookings.length})
          </button>
        </div>


        {error && (
          <p className="manager-error">{error}</p>
        )}


        {/* Add or edit guide form */}
        {showForm && (
          <form
            className="manager-form manager-guide-form"
            onSubmit={submit}
          >
            <h2>{editing ? 'Edit Guide' : 'Add Guide'}</h2>

            <label>
              Name
              <input
                name="name"
                value={form.name}
                onChange={change}
                required
              />
            </label>

            <label>
              Biography
              <textarea
                name="bio"
                value={form.bio || ''}
                onChange={change}
              />
            </label>


            <div className="manager-form-grid">
              <label>
                Languages
                <input
                  name="languages"
                  value={form.languages || ''}
                  onChange={change}
                  placeholder="English, Hindi"
                />
              </label>

              <label>
                Years of experience
                <input
                  type="number"
                  min="0"
                  name="years_experience"
                  value={form.years_experience}
                  onChange={change}
                />
              </label>

              <label>
                Daily rate (₹)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  name="daily_rate"
                  value={form.daily_rate}
                  onChange={change}
                  required
                />
              </label>

              <label>
                Photo
                <input
                  type="file"
                  accept="image/*"
                  name="photo"
                  onChange={e => setForm(prev => ({
                    ...prev,
                    photo: e.target.files[0] || null
                  }))}
                />
              </label>
            </div>


            <fieldset>
              <legend>Destinations covered</legend>

              <div className="manager-checkboxes">
                {dests.map(d => (
                  <label key={d.id}>
                    <input
                      type="checkbox"
                      checked={form.destination_ids.includes(d.id)}
                      onChange={() => toggle(d.id)}
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </fieldset>


            <div className="manager-checkboxes">
              <label>
                <input
                  type="checkbox"
                  name="is_verified"
                  checked={Boolean(form.is_verified)}
                  onChange={change}
                />
                Verified
              </label>

              <label>
                <input
                  type="checkbox"
                  name="is_active"
                  checked={Boolean(form.is_active)}
                  onChange={change}
                />
                Active
              </label>
            </div>


            <div className="manager-form-actions">
              <button
                className="manager-primary-button"
                disabled={busy}
              >
                {busy ? 'Saving...' : 'Save Guide'}
              </button>

              <button
                type="button"
                className="manager-secondary-button"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}


        {loading ? (
          <p>Loading...</p>
        ) : tab === 'guides' ? (

          /* Guide list */
          guides.length === 0 ? (
            <p className="empty-message">
              No guides added yet. Use Add Guide to create the first guide.
            </p>
          ) : (
            <div className="manager-table-wrap">
              <table className="manager-table">
                <thead>
                  <tr>
                    <th>Guide</th>
                    <th>Experience</th>
                    <th>Daily Rate</th>
                    <th>Destinations</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {guides.map(guide => (
                    <tr key={guide.id}>
                      <td>
                        <strong>{guide.name}</strong>
                        <small>{guide.languages}</small>
                      </td>

                      <td>{guide.years_experience} years</td>

                      <td>₹{guide.daily_rate}</td>

                      <td>
                        {(guide.destinations || [])
                          .map(d => d.name)
                          .join(', ') || '—'}
                      </td>

                      <td>
                        {guide.is_active ? 'Active' : 'Inactive'}
                        {guide.is_verified ? ' · Verified' : ''}
                      </td>

                      <td className="manager-actions">
                        <Link to={`/manager/guides/${guide.id}`}>
                          Details
                        </Link>

                        <button onClick={() => startEdit(guide)}>
                          Edit
                        </button>

                        <button onClick={() => remove(guide)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )

        ) : (

          /* Guide bookings */
          bookings.length === 0 ? (
            <p className="empty-message">
              No guide bookings found.
            </p>
          ) : (
            <div className="manager-table-wrap">
              <table className="manager-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Guide</th>
                    <th>Destination</th>
                    <th>Dates</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Update</th>
                  </tr>
                </thead>

                <tbody>
                  {bookings.map(booking => (
                    <tr key={booking.id}>
                      <td>
                        {booking.customer_name}
                        <small>{booking.customer_email}</small>
                      </td>

                      <td>{booking.guide_name}</td>

                      <td>{booking.destination_name}</td>

                      <td>
                        {booking.start_date}
                        <small>to {booking.end_date}</small>
                      </td>

                      <td>₹{booking.total_amount}</td>

                      <td>
                        <span className={`manager-status ${booking.booking_status}`}>
                          {booking.booking_status}
                        </span>
                      </td>

                      <td>
                        <select
                          value={booking.booking_status}
                          onChange={e => setBookingStatus(booking, e.target.value)}
                        >
                          <option value={booking.booking_status}>
                            {booking.booking_status}
                          </option>

                          {({
                            pending: ['confirmed', 'rejected', 'cancelled'],
                            confirmed: ['cancelled', 'completed']
                          })[booking.booking_status]?.map(s => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

      </main>
    </div>
  )
}

export default ManagerGuides
