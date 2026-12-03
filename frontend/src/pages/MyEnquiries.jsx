import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Pagination from '../components/Pagination'
import { getMyEnquiries } from '../services/packageService'
import { formatDateTime, humanise } from '../utils/format'

const PAGE_SIZE = 5

function MyEnquiries() {
  const [enquiries, setEnquiries] = useState([])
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
        const response = await getMyEnquiries({ page })

        if (active) {
          setEnquiries(response.data.results ?? [])
          setTotalCount(response.data.count ?? 0)
        }
      } catch (err) {
        console.error('Unable to load enquiries:', err)

        if (active) setError('Unable to load your questions. Please try again.')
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
        <h1>My questions</h1>

        {error ? (
          <p className="error-message">{error}</p>
        ) : loading ? (
          <p className="empty-message">Loading your questions...</p>
        ) : enquiries.length === 0 ? (
          <div className="empty-state">
            <h3>No questions yet</h3>
            <p>Ask us anything from a package page and our reply will show here.</p>

            <Link to="/packages" className="pk-button">
              Browse packages
            </Link>
          </div>
        ) : (
          <>
            <ul className="pk-list">
              {enquiries.map((enquiry) => (
                <li key={enquiry.id} className="pk-list-item pk-enquiry">
                  <div>
                    <p className="pk-muted">
                      <Link to={`/packages/${enquiry.package}`} className="pk-link">
                        {enquiry.package_name}
                      </Link>{' '}
                      · {formatDateTime(enquiry.created_at)}
                    </p>

                    <h3>{enquiry.subject}</h3>
                    <p>{enquiry.message}</p>

                    {enquiry.admin_response ? (
                      <div className="pk-reply">
                        <strong>Our reply</strong>
                        <p>{enquiry.admin_response}</p>
                      </div>
                    ) : (
                      <p className="pk-muted">Status: {humanise(enquiry.status)}</p>
                    )}
                  </div>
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

export default MyEnquiries
