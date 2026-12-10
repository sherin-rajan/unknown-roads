import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { getMyReviews } from '../services/reviewService'

export default function MyReviews() {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getMyReviews()
      .then(setReviews)
      .catch(() => setError('Unable to load your reviews.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page">
        <header className="pk-section-heading">
          <div>
            <p className="section-label">YOUR EXPERIENCES</p>
            <h1>My Reviews</h1>
            <p>Reviews you have shared about your trips.</p>
          </div>
        </header>

        {error && <p className="error-message">{error}</p>}

        {loading ? (
          <p>Loading reviews...</p>
        ) : reviews.length === 0 ? (
          <div className="empty-state">
            <h3>No reviews yet</h3>
            <p>
              After your arrival is confirmed, you can share your
              experience from your booking details.
            </p>

            <Link className="pk-button" to="/my-bookings">
              My bookings
            </Link>
          </div>
        ) : (
          <div className="pk-grid">
            {reviews.map((review) => (
              <article
                className="pk-card"
                key={review.id}
                style={{ padding: 18 }}
              >
                <p className="section-label">{review.package_name}</p>

                <h3>
                  {'★'.repeat(review.rating)}
                  {'☆'.repeat(5 - review.rating)}
                </h3>

                <p>{review.feedback}</p>

                <small>
                  Submitted{' '}
                  {new Date(review.created_at).toLocaleDateString()}
                </small>

                {review.is_hidden && (
                  <p className="manager-error">
                    This review is currently hidden from public pages.{' '}
                    {review.moderation_reason}
                  </p>
                )}

                {review.photos?.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      flexWrap: 'wrap',
                      marginTop: 12
                    }}
                  >
                    {review.photos.map((photo) => (
                      <img
                        key={photo.id}
                        src={photo.image}
                        alt="Review"
                        style={{
                          width: 76,
                          height: 76,
                          objectFit: 'cover',
                          borderRadius: 8
                        }}
                      />
                    ))}
                  </div>
                )}

                <p>
                  <Link to="/packages">Explore more packages</Link>
                </p>
              </article>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
