import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import Navbar from '../../components/Navbar'
import {
  getManagerEnquiry,
  updateManagerEnquiry
} from '../../services/managerService'


function ManagerEnquiryDetails() {
  const { id } = useParams()

  const [enquiry, setEnquiry] = useState(null)
  const [response, setResponse] = useState('')
  const [status, setStatus] = useState('pending')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')


  // Load enquiry details
  useEffect(() => {
    const loadEnquiry = async () => {
      try {
        const data = await getManagerEnquiry(id)

        setEnquiry(data)
        setResponse(data.admin_response || '')
        setStatus(data.status)
      } catch (e) {
        setError(e.response?.data?.detail || 'Unable to load enquiry.')
      }
    }

    loadEnquiry()
  }, [id])


  // Save the response and update enquiry status
  const save = async (e) => {
    e.preventDefault()

    setBusy(true)
    setError('')

    try {
      const data = await updateManagerEnquiry(id, {
        admin_response: response,
        status
      })

      setEnquiry(data)
      setResponse(data.admin_response || '')
      setStatus(data.status)
    } catch (e) {
      setError(e.response?.data?.detail || 'Unable to save response.')
    } finally {
      setBusy(false)
    }
  }


  return (
    <div className="app">
      <Navbar />

      <main className="manager-page">
        <Link
          className="manager-back-link"
          to="/manager/enquiries"
        >
          ← Back to Enquiries
        </Link>


        {error && (
          <p className="manager-error">{error}</p>
        )}


        {!enquiry && !error ? (
          <p>Loading enquiry...</p>
        ) : enquiry && (
          <>
            <p className="section-label">
              CUSTOMER ENQUIRY · #{enquiry.id}
            </p>

            <h1>{enquiry.subject}</h1>


            <section className="manager-detail-grid">
              <div>
                <small>Customer</small>
                <p>
                  {enquiry.customer_username} · {enquiry.customer_email}
                </p>
              </div>

              <div>
                <small>Package</small>
                <p>{enquiry.package_name}</p>
              </div>

              <div>
                <small>Received</small>
                <p>
                  {new Date(enquiry.created_at).toLocaleString()}
                </p>
              </div>

              <div>
                <small>Status</small>
                <p>{enquiry.status}</p>
              </div>
            </section>


            <section className="manager-detail-section">
              <h2>Customer Message</h2>

              <p className="manager-message-box">
                {enquiry.message}
              </p>
            </section>


            <form
              className="manager-form"
              onSubmit={save}
            >
              <h2>Send Response</h2>

              <label>
                Response

                <textarea
                  rows="6"
                  value={response}
                  onChange={e => setResponse(e.target.value)}
                  required
                />
              </label>


              <label>
                Enquiry Status

                <select
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                >
                  <option value="pending">Pending</option>
                  <option value="responded">Responded</option>
                  <option value="closed">Closed</option>
                </select>
              </label>


              <button
                className="manager-primary-button"
                disabled={busy}
              >
                {busy ? 'Saving...' : 'Save Response'}
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  )
}

export default ManagerEnquiryDetails
