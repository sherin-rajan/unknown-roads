import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import Navbar from '../../components/Navbar'
import { getManagerBookings } from '../../services/managerService'


function ManagerBookings() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''

  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const bookingStatuses = [
    'pending',
    'awaiting_payment',
    'confirmed',
    'rejected',
    'cancelled',
    'completed',
    'expired'
  ]


  // Load bookings from the backend
  useEffect(() => {
    const loadBookings = async () => {
      try {
        const data = await getManagerBookings()
        setItems(data)
      } catch (e) {
        setError(e.response?.data?.detail || 'Unable to load bookings.')
      } finally {
        setLoading(false)
      }
    }

    loadBookings()
  }, [])


  // Filter bookings by status and search input
  const visible = useMemo(() => {
    return items.filter(b => {
      const matchesStatus = !status || b.booking_status === status

      const searchText = `
        ${b.booking_reference}
        ${b.package_name}
        ${b.customer_username}
        ${b.customer_email}
      `.toLowerCase()

      const matchesSearch = searchText.includes(search.toLowerCase())

      return matchesStatus && matchesSearch
    })
  }, [items, status, search])


  return (
    <div className="app">
      <Navbar />

      <main className="manager-page">
        <div className="manager-page-heading">
          <div>
            <p className="section-label">MANAGEMENT</p>
            <h1>Bookings</h1>
            <p>Review customer bookings and manage their status.</p>
          </div>
        </div>


        <div className="manager-toolbar">
          <input
            type="text"
            placeholder="Search reference, package or customer..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select
            value={status}
            onChange={e => setParams(e.target.value ? { status: e.target.value } : {})}
          >
            <option value="">All statuses</option>

            {bookingStatuses.map(s => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>


        {error && (
          <p className="manager-error">{error}</p>
        )}


        {loading ? (
          <p>Loading bookings...</p>
        ) : visible.length === 0 ? (
          <p className="empty-message">No bookings found.</p>
        ) : (
          <div className="manager-table-wrap">
            <table className="manager-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Customer</th>
                  <th>Package</th>
                  <th>Departure</th>
                  <th>Travellers</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {visible.map(b => (
                  <tr key={b.id}>
                    <td>
                      <strong>{b.booking_reference}</strong>
                    </td>

                    <td>
                      {b.customer_username}
                      <small>{b.customer_email}</small>
                    </td>

                    <td>{b.package_name}</td>

                    <td>
                      {b.departure_start_date || '—'}
                      <small>
                        to {b.departure_end_date || '—'}
                      </small>
                    </td>

                    <td>{b.number_of_travellers}</td>

                    <td>₹{b.total_amount}</td>

                    <td>
                      <span className={`manager-status ${b.booking_status}`}>
                        {b.booking_status?.replace('_', ' ')}
                      </span>
                    </td>

                    <td>
                      <Link to={`/manager/bookings/${b.id}`}>
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}

export default ManagerBookings
