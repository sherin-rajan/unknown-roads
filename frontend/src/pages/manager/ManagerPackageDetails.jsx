import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import {
  getManagerPackage,
  getManagerPackageDepartures,
  saveManagerPackageDeparture,
  getGroupSizes,
} from '../../services/managerService'
import { formatDate, formatPrice } from '../../utils/format'

const emptyDeparture = {
  start_date: '',
  end_date: '',
  booking_deadline: '',
  price_per_person: '',
  group_size: '',
  pickup_time: '',
  icebreaker_venue: '',
}

function ManagerPackageDetails() {
  const { id } = useParams()
  const [pkg, setPkg] = useState(null)
  const [departures, setDepartures] = useState([])
  const [groupSizes, setGroupSizes] = useState([])
  const [form, setForm] = useState(emptyDeparture)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [packageData, departureData, sizeData] = await Promise.all([
        getManagerPackage(id),
        getManagerPackageDepartures(id),
        getGroupSizes(),
      ])
      setPkg(packageData)
      setDepartures(departureData)
      setGroupSizes(sizeData)
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to load package details.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id])

  const change = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const editDeparture = (departure) => {
    setEditingId(departure.id)
    setForm({
      start_date: departure.start_date || '',
      end_date: departure.end_date || '',
      booking_deadline: departure.booking_deadline || '',
      price_per_person: departure.price_per_person || '',
      group_size: departure.group_size ? String(departure.group_size) : '',
      pickup_time: departure.pickup_time || '',
      icebreaker_venue: departure.icebreaker_venue || '',
    })
    setNotice('')
    setError('')
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
  }

  const resetForm = () => {
    setForm(emptyDeparture)
    setEditingId(null)
  }

  const submitDeparture = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')

    const data = {
      ...form,
      booking_deadline: form.booking_deadline || null,
      price_per_person: form.price_per_person,
      group_size: pkg.trip_mode === 'group' ? Number(form.group_size) : null,
      pickup_time: form.pickup_time || null,
    }

    try {
      await saveManagerPackageDeparture(id, editingId, data)
      resetForm()
      setNotice(editingId ? 'Departure updated successfully.' : 'Departure added successfully.')
      const updated = await getManagerPackageDepartures(id)
      setDepartures(updated)
    } catch (err) {
      const detail = err.response?.data
      setError(
        typeof detail === 'object'
          ? Object.entries(detail).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`).join(' | ')
          : 'Unable to save departure.'
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="app"><Navbar /><main className="manager-page"><p>Loading package...</p></main></div>

  return (
    <div className="app">
      <Navbar />
      <main className="manager-page">
        <Link className="manager-back-link" to="/manager/packages">← Back to Packages</Link>
        {error && <p className="manager-error">{error}</p>}
        {pkg && (
          <>
            <div className="manager-page-heading">
              <div>
                <p className="section-label">PACKAGE DETAILS · #{pkg.id}</p>
                <h1>{pkg.name}</h1>
                <p>{pkg.publication_status} · {pkg.status}</p>
              </div>
              <Link className="manager-primary-button" to={`/manager/packages/${pkg.id}/edit`}>Edit Package</Link>
            </div>

            {pkg.cover_image && <img className="manager-detail-image" src={pkg.cover_image} alt={pkg.name} />}

            <section className="manager-detail-grid">
              {[
                ['Description', pkg.description],
                ['Destination', pkg.main_destination_name || pkg.main_destination],
                ['Trip mode', pkg.trip_mode],
                ['Group type', pkg.group_type || '—'],
                ['Duration', `${pkg.duration_days} days / ${pkg.duration_nights} nights`],
                ['Difficulty', pkg.difficulty || '—'],
                ['Minimum travellers', pkg.min_travellers],
                ['Cancellation window', `${pkg.cancellation_days_before} days`],
                ['Default booking cutoff', `${pkg.booking_cutoff_days} days before departure`],
                ['Categories', (pkg.categories || []).map((category) => category.name).join(', ') || '—'],
              ].map(([label, value]) => (
                <div key={label}><small>{label}</small><p>{value ?? '—'}</p></div>
              ))}
            </section>

            <section className="manager-detail-section">
              <h2>Highlights</h2><p>{pkg.highlights || 'No highlights added.'}</p>
              <h2>Inclusions</h2><p>{pkg.inclusions || 'No inclusions added.'}</p>
              <h2>Exclusions</h2><p>{pkg.exclusions || 'No exclusions added.'}</p>
            </section>

            <section className="manager-detail-section manager-departures-section">
              <div className="manager-page-heading">
                <div><h2>Departure Dates</h2><p>Set a booking deadline for each departure. Leave it blank to use the package's default cutoff.</p></div>
              </div>

              {departures.length === 0 ? <p className="empty-message">No departures added yet.</p> : (
                <div className="manager-table-wrap">
                  <table className="manager-table">
                    <thead><tr><th>Travel dates</th><th>Price</th><th>Seats</th><th>Booking deadline</th><th>Actions</th></tr></thead>
                    <tbody>
                      {departures.map((departure) => {
                        const defaultDeadline = new Date(`${departure.start_date}T00:00:00`)
                        defaultDeadline.setDate(defaultDeadline.getDate() - Number(pkg.booking_cutoff_days || 0))
                        const defaultText = `${defaultDeadline.getFullYear()}-${String(defaultDeadline.getMonth() + 1).padStart(2, '0')}-${String(defaultDeadline.getDate()).padStart(2, '0')}`
                        return (
                          <tr key={departure.id}>
                            <td>{formatDate(departure.start_date)} – {formatDate(departure.end_date)}</td>
                            <td>{formatPrice(departure.price_per_person)}</td>
                            <td>{pkg.trip_mode === 'group' ? `${departure.available_seats}/${departure.total_seats}` : 'Private'}</td>
                            <td>{formatDate(departure.booking_deadline || defaultText)}{!departure.booking_deadline && <small>Package default</small>}</td>
                            <td><button type="button" className="manager-table-link" onClick={() => editDeparture(departure)}>Edit</button></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <form className="manager-form manager-departure-form" onSubmit={submitDeparture}>
                <h3>{editingId ? 'Edit Departure' : 'Add Departure'}</h3>
                <div className="manager-form-grid">
                  <label>Start date<input type="date" name="start_date" value={form.start_date} onChange={change} required /></label>
                  <label>End date<input type="date" name="end_date" value={form.end_date} onChange={change} required min={form.start_date || undefined} /></label>
                  <label>Last booking date<input type="date" name="booking_deadline" value={form.booking_deadline} onChange={change} max={form.start_date || undefined} /><small>Leave blank to use the default cutoff ({pkg.booking_cutoff_days} days before departure).</small></label>
                  <label>Price per person<input type="number" name="price_per_person" min="0.01" step="0.01" value={form.price_per_person} onChange={change} required /></label>
                  {pkg.trip_mode === 'group' && (
                    <label>Group size<select name="group_size" value={form.group_size} onChange={change} required><option value="">Select group size</option>{groupSizes.map((size) => <option key={size.id} value={size.id}>{size.name} – {size.capacity} seats</option>)}</select></label>
                  )}
                  <label>Pickup time<input type="time" name="pickup_time" value={form.pickup_time} onChange={change} /></label>
                  {pkg.icebreaker_enabled && <label>Icebreaker venue<input name="icebreaker_venue" value={form.icebreaker_venue} onChange={change} /></label>}
                </div>
                {error && <p className="manager-error">{error}</p>}
                {notice && <p className="form-success">{notice}</p>}
                <div className="manager-form-actions">
                  <button className="manager-primary-button" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update Departure' : 'Add Departure'}</button>
                  {editingId && <button type="button" className="manager-secondary-button" onClick={resetForm}>Cancel Edit</button>}
                </div>
              </form>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default ManagerPackageDetails
