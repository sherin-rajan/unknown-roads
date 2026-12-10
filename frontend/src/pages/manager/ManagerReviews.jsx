import { useEffect, useState } from 'react'
import Navbar from '../../components/Navbar'
import {
  getManagerReviews,
  updateManagerReview
} from '../../services/reviewService'

export default function ManagerReviews() {
  const [reviews, setReviews] = useState([])
  const [filter, setFilter] = useState('visible')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)

  const loadReviews = () => {
    const params = filter === 'all' ? {} : { visibility: filter }

    return getManagerReviews(params)
      .then(setReviews)
      .catch(() => setError('Unable to load reviews.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    setLoading(true)
    setError('')
    loadReviews()
  }, [filter])

  const handleAction = async (id, action) => {
    let reason = ''

    if (action === 'hide') {
      reason = window.prompt('Why are you hiding this review?') || ''

      if (!reason.trim()) return
    }

    setBusy(id)
    setError('')

    try {
      await updateManagerReview(id, { action, reason })
      await loadReviews()
    } catch (error) {
      setError(
        error.response?.data?.detail ||
        error.response?.data?.reason ||
        'Unable to update review.'
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="app">
      <Navbar />

      <main className="manager-page">
        <div className="manager-page-heading">
          <div>
            <p className="section-label">CUSTOMER FEEDBACK</p>
            <h1>Reviews</h1>
            <p>
              Feature selected reviews on the homepage or hide content
              that breaks the review guidelines.
            </p>
          </div>
        </div>

        <div className="manager-toolbar">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="visible">Visible reviews</option>
            <option value="hidden">Hidden reviews</option>
            <option value="all">All reviews</option>
          </select>
        </div>

        {error && <p className="manager-error">{error}</p>}

        {loading ? (
          <p>Loading reviews...</p>
        ) : reviews.length === 0 ? (
          <p className="empty-message">No reviews found.</p>
        ) : (
          <div className="manager-review-list">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="manager-detail-section"
                style={{ marginBottom: 16 }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <h2>{review.package_name}</h2>
                    <p>
                      {review.customer_name} ·{' '}
                      {'★'.repeat(review.rating)}
                      {'☆'.repeat(5 - review.rating)}
                    </p>
                  </div>

                  <span
                    className={`manager-status ${
                      review.is_hidden ? 'cancelled' : 'confirmed'
                    }`}
                  >
                    {review.is_hidden
                      ? 'Hidden'
                      : review.is_featured
                        ? 'Featured on homepage'
                        : 'Public on package page'}
                  </span>
                </div>

                <p>{review.feedback}</p>

                {review.photos?.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      flexWrap: 'wrap'
                    }}
                  >
                    {review.photos.map((photo) => (
                      <img
                        key={photo.id}
                        src={photo.image}
                        alt="Customer review"
                        style={{
                          width: 100,
                          height: 100,
                          objectFit: 'cover',
                          borderRadius: 8
                        }}
                      />
                    ))}
                  </div>
                )}

                {review.moderation_reason && (
                  <p>
                    <strong>Hide reason:</strong>{' '}
                    {review.moderation_reason}
                  </p>
                )}

                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginTop: 14
                  }}
                >
                  {!review.is_hidden && (
                    <button
                      className="manager-primary-button"
                      disabled={busy === review.id}
                      onClick={() =>
                        handleAction(
                          review.id,
                          review.is_featured ? 'unfeature' : 'feature'
                        )
                      }
                    >
                      {review.is_featured
                        ? 'Remove from homepage'
                        : 'Feature on homepage'}
                    </button>
                  )}

                  {review.is_hidden ? (
                    <button
                      className="manager-secondary-button"
                      disabled={busy === review.id}
                      onClick={() => handleAction(review.id, 'restore')}
                    >
                      Restore review
                    </button>
                  ) : (
                    <button
                      className="manager-secondary-button"
                      disabled={busy === review.id}
                      onClick={() => handleAction(review.id, 'hide')}
                    >
                      Hide review
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
