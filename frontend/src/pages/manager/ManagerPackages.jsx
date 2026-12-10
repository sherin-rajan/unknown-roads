import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import {
  deleteManagerPackage,
  getManagerPackages
} from '../../services/managerService'

const getDestinationName = (packageItem) => {
  return (
    packageItem?.main_destination_name ||
    packageItem?.main_destination?.name ||
    `Destination #${packageItem?.main_destination}`
  )
}

function ManagerPackages() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''

  const [packages, setPackages] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadPackages = async () => {
    setLoading(true)
    setError('')

    try {
      const data = await getManagerPackages()
      setPackages(data)
    } catch (error) {
      setError(
        error.response?.data?.detail || 'Unable to load packages.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPackages()
  }, [])

  const filteredPackages = useMemo(() => {
    return packages.filter((packageItem) => {
      const matchesStatus =
        !status || packageItem.publication_status === status

      const searchText =
        `${packageItem.name} ${getDestinationName(packageItem)}`.toLowerCase()

      const matchesSearch = searchText.includes(search.toLowerCase())

      return matchesStatus && matchesSearch
    })
  }, [packages, status, search])

  const handleDelete = async (packageItem) => {
    const confirmed = window.confirm(
      `Delete package “${packageItem.name}”? This cannot be undone.`
    )

    if (!confirmed) return

    try {
      await deleteManagerPackage(packageItem.id)
      await loadPackages()
    } catch (error) {
      setError(
        error.response?.data?.detail ||
        'This package cannot be deleted. Check whether it has bookings or related records.'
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
            <h1>Package Management</h1>
            <p>View, create and maintain all travel packages.</p>
          </div>

          <Link
            className="manager-primary-button"
            to="/manager/packages/new"
          >
            + Add Package
          </Link>
        </div>

        <div className="manager-toolbar">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search packages..."
          />

          <select
            value={status}
            onChange={(e) =>
              setParams(e.target.value ? { status: e.target.value } : {})
            }
          >
            <option value="">All publication statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        {error && <p className="manager-error">{error}</p>}

        {loading ? (
          <p className="empty-message">Loading packages...</p>
        ) : filteredPackages.length === 0 ? (
          <p className="empty-message">No packages found.</p>
        ) : (
          <div className="manager-table-wrap">
            <table className="manager-table">
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Destination</th>
                  <th>Duration</th>
                  <th>Trip Mode</th>
                  <th>Publication</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredPackages.map((packageItem) => (
                  <tr key={packageItem.id}>
                    <td>
                      <strong>{packageItem.name}</strong>
                      <small>Package #{packageItem.id}</small>
                    </td>

                    <td>{getDestinationName(packageItem)}</td>

                    <td>
                      {packageItem.duration_days} days /{' '}
                      {packageItem.duration_nights} nights
                    </td>

                    <td>{packageItem.trip_mode}</td>

                    <td>
                      <span
                        className={`manager-status ${packageItem.publication_status}`}
                      >
                        {packageItem.publication_status}
                      </span>
                    </td>

                    <td className="manager-actions">
                      <Link to={`/manager/packages/${packageItem.id}`}>
                        Details
                      </Link>

                      <Link to={`/manager/packages/${packageItem.id}/edit`}>
                        Edit
                      </Link>

                      <button onClick={() => handleDelete(packageItem)}>
                        Delete
                      </button>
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

export default ManagerPackages
