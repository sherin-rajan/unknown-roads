import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import AuthPrompt from '../components/AuthPrompt'
import GuideAvatar from '../components/GuideAvatar'
import { createGuideBooking, getGuideById } from '../services/guideService'
import { extractError, formatDate, formatPrice } from '../utils/format'

const MAX_DAYS = 15

// Local date as YYYY-MM-DD, for the date inputs.
function isoDate(offsetDays = 0) {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return date.toLocaleDateString('en-CA')
}

function daysBetween(start, end) {
  if (!start || !end) return 0

  const first = new Date(`${start}T00:00:00`)
  const last = new Date(`${end}T00:00:00`)

  return Math.round((last - first) / 86400000) + 1
}

function GuideDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [guide, setGuide] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [destinationId, setDestinationId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [people, setPeople] = useState(1)
  const [notes, setNotes] = useState('')
  const [termsAccepted, setTermsAccepted] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [promptOpen, setPromptOpen] = useState(false)

  useEffect(() => {
    let active = true

    const load = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await getGuideById(id)

        if (active) {
          setGuide(response.data)

          const places = response.data.destinations || []
          if (places.length === 1) setDestinationId(String(places[0].id))
        }
      } catch (err) {
        console.error('Unable to load the guide:', err)

        if (active) {
          setError(
            err.response?.status === 404
              ? 'This guide could not be found.'
              : 'Unable to load this guide. Please try again.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [id])

  if (loading) {
    return (
      <div className="app">
        <Navbar />
        <p className="empty-message">Loading guide...</p>
      </div>
    )
  }

  if (error || !guide) {
    return (
      <div className="app">
        <Navbar />

        <main className="pk-page pk-center">
          <h2>Something went wrong</h2>
          <p>{error || 'This guide could not be found.'}</p>

          <Link to="/guides" className="pk-link">
            ← Back to all guides
          </Link>
        </main>
      </div>
    )
  }

  const days = daysBetween(startDate, endDate)
  const total = days > 0 ? Number(guide.daily_rate) * days : null

  const overlapsBusy =
    startDate &&
    endDate &&
    (guide.busy_ranges || []).some(
      (range) => startDate <= range.end_date && endDate >= range.start_date
    )

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    if (!user) {
      setPromptOpen(true)
      return
    }

    if (user.role !== 'customer') {
      setFormError('Only customer accounts can book a guide.')
      return
    }

    if (!destinationId) {
      setFormError('Please choose where you need the guide.')
      return
    }

    if (!startDate || !endDate) {
      setFormError('Please choose your dates.')
      return
    }

    if (days < 1) {
      setFormError('The last day cannot be before the first day.')
      return
    }

    if (days > MAX_DAYS) {
      setFormError(`A guide can be booked for at most ${MAX_DAYS} days at a time.`)
      return
    }

    if (overlapsBusy) {
      setFormError('The guide is busy on some of those dates. Please pick other dates.')
      return
    }

    if (!termsAccepted) {
      setFormError('Please accept the terms and the cancellation policy.')
      return
    }

    setSubmitting(true)

    try {
      await createGuideBooking({
        guide: guide.id,
        destination: Number(destinationId),
        start_date: startDate,
        end_date: endDate,
        number_of_people: Number(people),
        notes: notes.trim(),
        terms_accepted: termsAccepted,
      })

      navigate('/my-guide-bookings', {
        state: {
          message:
            'Your request has been sent. We will confirm it and update you here.',
        },
      })
    } catch (err) {
      console.error('Guide booking failed:', err)
      setFormError(extractError(err, 'We could not send your request. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page pk-narrow">
        <Link to="/guides" className="pk-back-dark">
          ← All guides
        </Link>

        <header className="pk-guide-header">
          <GuideAvatar guide={guide} size="xlarge" />

          <div>
            <h1>
              {guide.name}
              {guide.is_verified && <span className="pk-verified">Verified</span>}
            </h1>

            <p className="pk-muted">
              {guide.years_experience}{' '}
              {guide.years_experience === 1 ? 'year' : 'years'} of experience
              {guide.languages ? ` · Speaks ${guide.languages}` : ''}
            </p>

            <p className="pk-guide-rate">
              {formatPrice(guide.daily_rate)} <small>per day</small>
            </p>
          </div>
        </header>

        {guide.bio && (
          <section className="pk-block">
            <h2>About {guide.name}</h2>
            <p className="pk-text">{guide.bio}</p>
          </section>
        )}

        {guide.destinations?.length > 0 && (
          <section className="pk-block">
            <h2>Where they guide</h2>

            <div className="pk-chips">
              {guide.destinations.map((place) => (
                <Link key={place.id} to={`/destinations/${place.id}`}>
                  <span>{place.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="pk-block">
          <h2>Book {guide.name}</h2>

          {guide.busy_ranges?.length > 0 && (
            <div className="pk-busy">
              <strong>Not available on:</strong>
              <ul>
                {guide.busy_ranges.map((range) => (
                  <li key={`${range.start_date}-${range.end_date}`}>
                    {formatDate(range.start_date)} - {formatDate(range.end_date)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form className="pk-form" onSubmit={handleSubmit}>
            {formError && (
              <div className="form-error" role="alert">
                {formError}
              </div>
            )}

            <label htmlFor="guide-place">Where do you need the guide?</label>
            <select
              id="guide-place"
              value={destinationId}
              onChange={(event) => setDestinationId(event.target.value)}
            >
              <option value="">Choose a destination</option>
              {(guide.destinations || []).map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </select>

            <div className="pk-grid-2">
              <label>
                First day
                <input
                  type="date"
                  min={isoDate(1)}
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value)

                    if (!endDate || endDate < event.target.value) {
                      setEndDate(event.target.value)
                    }
                  }}
                />
              </label>

              <label>
                Last day
                <input
                  type="date"
                  min={startDate || isoDate(1)}
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                />
              </label>
            </div>

            {overlapsBusy && (
              <p className="form-error">
                The guide is busy on some of those dates.
              </p>
            )}

            <label htmlFor="guide-people">Number of people</label>
            <input
              id="guide-people"
              type="number"
              min={1}
              max={10}
              value={people}
              onChange={(event) => setPeople(event.target.value)}
            />

            <label htmlFor="guide-notes">Anything we should know? (optional)</label>
            <textarea
              id="guide-notes"
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Places you want to see, pace, special needs..."
            />

            <label className="pk-check">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(event) => setTermsAccepted(event.target.checked)}
              />
              I am 18 or older, and I accept the terms and the cancellation
              policy. A guide booking can be cancelled free of charge until 3
              days before it starts.
            </label>

            <div className="pk-summary-box">
              <div>
                <small>
                  {days > 0
                    ? `${days} ${days === 1 ? 'day' : 'days'} × ${formatPrice(guide.daily_rate)}`
                    : 'Estimated total'}
                </small>
                <strong>{total !== null ? formatPrice(total) : '-'}</strong>
              </div>

              <button type="submit" className="pk-button" disabled={submitting}>
                {submitting ? 'Sending...' : 'Request this guide'}
              </button>
            </div>

            <p className="pk-note">
              You will not be charged yet. We confirm the guide first.
            </p>
          </form>
        </section>
      </main>

      <AuthPrompt
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        returnTo={`/guides/${guide.id}`}
        message="Create a free account to book a guide. It takes about a minute."
      />

      <Footer />
    </div>
  )
}

export default GuideDetails
