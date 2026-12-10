import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import Navbar from '../../components/Navbar'
import { getManagerEnquiries } from '../../services/managerService'


function ManagerEnquiries() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''

  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')


  // Load customer enquiries
  useEffect(() => {
    getManagerEnquiries()
      .then(setItems)
      .catch(e => {
        setError(e.response?.data?.detail || 'Unable to load enquiries.')
      })
      .finally(() => setLoading(false))
  }, [])


  // Apply search and status filters
  const visible = useMemo(() => {
    return items.filter(x => {
      const matchesStatus = !status || x.status === status

      const searchText = `${x.subject} ${x.customer_username} ${x.package_name}`.toLowerCase()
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
            <h1>Customer Enquiries</h1>
            <p>Read customer questions and send responses.</p>
          </div>
        </div>


        <div className="manager-toolbar">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search enquiries..."
          />

          <select
            value={status}
            onChange={e => setParams(e.target.value ? { status: e.target.value } : {})}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="responded">Responded</option>
            <option value="closed">Closed</option>
          </select>
        </div>


        {error && (
          <p className="manager-error">{error}</p>
        )}


        {loading ? (
          <p>Loading enquiries...</p>
        ) : visible.length === 0 ? (
          <p className="empty-message">No enquiries found.</p>
        ) : (
          <div className="manager-table-wrap">
            <table className="manager-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Customer</th>
                  <th>Package</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {visible.map(x => (
                  <tr key={x.id}>
                    <td>
                      <strong>{x.subject}</strong>
                      <small>
                        {x.message.slice(0, 90)}
                        {x.message.length > 90 ? '…' : ''}
                      </small>
                    </td>

                    <td>
                      {x.customer_username}
                      <small>{x.customer_email}</small>
                    </td>

                    <td>{x.package_name}</td>

                    <td>
                      {new Date(x.created_at).toLocaleDateString()}
                    </td>

                    <td>
                      <span className={`manager-status ${x.status}`}>
                        {x.status}
                      </span>
                    </td>

                    <td>
                      <Link to={`/manager/enquiries/${x.id}`}>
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

export default ManagerEnquiries
