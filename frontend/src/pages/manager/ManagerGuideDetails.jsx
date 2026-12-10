import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import Navbar from '../../components/Navbar'
import { getManagerGuide } from '../../services/managerService'


function ManagerGuideDetails() {
  const { id } = useParams()

  const [guide, setGuide] = useState(null)
  const [error, setError] = useState('')


  // Load guide details
  useEffect(() => {
    const loadGuide = async () => {
      try {
        const data = await getManagerGuide(id)
        setGuide(data)
      } catch (e) {
        setError(e.response?.data?.detail || 'Unable to load guide.')
      }
    }

    loadGuide()
  }, [id])


  return (
    <div className="app">
      <Navbar />

      <main className="manager-page">
        <Link
          className="manager-back-link"
          to="/manager/guides"
        >
          ← Back to Guides
        </Link>


        {error && (
          <p className="manager-error">{error}</p>
        )}


        {!guide && !error ? (
          <p>Loading guide...</p>
        ) : guide && (
          <>
            <div className="manager-page-heading">
              <div>
                <p className="section-label">
                  GUIDE DETAILS · #{guide.id}
                </p>

                <h1>{guide.name}</h1>

                <p>
                  {guide.is_active ? 'Active' : 'Inactive'}
                  {' · '}
                  {guide.is_verified ? 'Verified' : 'Not verified'}
                </p>
              </div>

              <Link
                className="manager-primary-button"
                to="/manager/guides"
              >
                Manage Guides
              </Link>
            </div>


            {guide.photo && (
              <img
                className="manager-detail-image manager-guide-photo"
                src={guide.photo}
                alt={guide.name}
              />
            )}


            <section className="manager-detail-grid">
              <div>
                <small>Languages</small>
                <p>{guide.languages || '—'}</p>
              </div>

              <div>
                <small>Experience</small>
                <p>{guide.years_experience} years</p>
              </div>

              <div>
                <small>Daily Rate</small>
                <p>₹{guide.daily_rate}</p>
              </div>

              <div>
                <small>Destinations</small>
                <p>
                  {(guide.destinations || [])
                    .map(d => d.name)
                    .join(', ') || '—'}
                </p>
              </div>
            </section>


            <section className="manager-detail-section">
              <h2>Biography</h2>

              <p>
                {guide.bio || 'No biography provided.'}
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default ManagerGuideDetails
