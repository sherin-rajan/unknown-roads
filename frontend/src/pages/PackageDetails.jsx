import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import AuthPrompt from '../components/AuthPrompt'
import SavePackageButton from '../components/SavePackageButton'
import GuideAvatar from '../components/GuideAvatar'
import { createEnquiry, getPackageById } from '../services/packageService'
import { getPackageReviews } from '../services/reviewService'
import {
  DIFFICULTY_LABELS,
  STAY_TYPE_LABELS,
  TRAVELLER_TYPE_LABELS,
  VEHICLE_LABELS,
  extractError,
  formatDate,
  formatPrice,
  formatTime,
  imageUrl,
  splitLines,
  tripLabel,
} from '../utils/format'

function priceBasisText(basis) {
  return basis === 'per_person' ? 'per person' : 'per booking'
}

function DepartureCard({ departure, pkg, onBook }) {
  const isGroup = pkg.trip_mode === 'group'
  const options = departure.private_options || []

  const privateSoldOut =
    !isGroup &&
    options.length > 0 &&
    options.every((option) => option.slots_left === 0)

  let buttonText = 'Book this departure'
  let canBook = true

  if (pkg.status !== 'scheduled') {
    buttonText = 'Not open for booking yet'
    canBook = false
  } else if (!departure.is_booking_open) {
    buttonText = 'Bookings closed'
    canBook = false
  } else if (departure.availability_status === 'full' || privateSoldOut) {
    buttonText = 'Fully booked'
    canBook = false
  } else if (departure.availability_status !== 'available') {
    buttonText = 'Not available'
    canBook = false
  }

  return (
    <article className="pk-departure">
      <div className="pk-departure-main">
        <h3>
          {formatDate(departure.start_date)} - {formatDate(departure.end_date)}
        </h3>

        <ul className="pk-facts">
          {departure.pickup_time && (
            <li>Pickup at {formatTime(departure.pickup_time)}</li>
          )}

          {pkg.icebreaker_enabled && departure.icebreaker_venue && (
            <li>Icebreaker meetup at {departure.icebreaker_venue}</li>
          )}

          {departure.booking_closes_on && (
            <li>
              {departure.is_booking_open ? 'Bookings close' : 'Booking closed on'}{' '}
              {formatDate(departure.booking_closes_on)}
            </li>
          )}

          {isGroup && (
            <li>
              {departure.available_seats} of {departure.total_seats} seats left
              {departure.group_size_name ? ` (${departure.group_size_name} group)` : ''}
            </li>
          )}
        </ul>

        {departure.guide && (
          <Link
            to={`/guides/${departure.guide.id}`}
            className="pk-guide-chip"
          >
            <GuideAvatar guide={departure.guide} size="small" />
            <span>
              Your guide: <strong>{departure.guide.name}</strong>
              {departure.guide.is_verified ? ' · Verified' : ''}
            </span>
          </Link>
        )}

        {isGroup && (
          <p className="pk-departure-price-line">
            {formatPrice(departure.price_per_person)} <small>per person</small>
          </p>
        )}

        {!isGroup && options.length === 0 && (
          <p className="pk-departure-price-line">
            {formatPrice(departure.price_per_person)} <small>per person</small>
          </p>
        )}

        {!isGroup && options.length > 0 && (
          <table className="pk-options">
            <thead>
              <tr>
                <th>Who</th>
                <th>Vehicle</th>
                <th>Price</th>
                <th>Slots left</th>
              </tr>
            </thead>
            <tbody>
              {options.map((option) => (
                <tr key={option.id}>
                  <td>{TRAVELLER_TYPE_LABELS[option.traveller_type]}</td>
                  <td>{VEHICLE_LABELS[option.vehicle]}</td>
                  <td>
                    {formatPrice(option.price)}{' '}
                    <small>{priceBasisText(option.price_basis)}</small>
                  </td>
                  <td>{option.slots_left === 0 ? 'Full' : option.slots_left}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <button
        type="button"
        className="pk-button"
        disabled={!canBook}
        onClick={() => onBook(departure.id)}
      >
        {buttonText}
      </button>
    </article>
  )
}

function EnquiryForm({ pkg, user, onNeedAuth }) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  if (pkg.status !== 'scheduled') return null

  if (user && user.role !== 'customer') return null

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSending(true)

    try {
      await createEnquiry(pkg.id, { subject: subject.trim(), message: message.trim() })
      setSent(true)
      setSubject('')
      setMessage('')
    } catch (err) {
      setError(extractError(err, 'Unable to send your question. Please try again.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="pk-block" id="enquiry">
      <h2>Have a question?</h2>

      {!user ? (
        <>
          <p>Create a free account and ask us anything about this trip.</p>
          <button type="button" className="pk-button" onClick={onNeedAuth}>
            Ask a question
          </button>
        </>
      ) : sent ? (
        <div className="form-success" role="status">
          Thank you. We have your question and will reply soon.{' '}
          <Link to="/my-enquiries">View my enquiries</Link>
        </div>
      ) : (
        <form className="pk-form" onSubmit={handleSubmit}>
          {error && <div className="form-error" role="alert">{error}</div>}

          <label htmlFor="enquiry-subject">Subject</label>
          <input
            id="enquiry-subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            maxLength={150}
            required
          />

          <label htmlFor="enquiry-message">Your question</label>
          <textarea
            id="enquiry-message"
            rows={4}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
          />

          <button type="submit" className="pk-button" disabled={sending}>
            {sending ? 'Sending...' : 'Send question'}
          </button>
        </form>
      )}
    </section>
  )
}

function PackageDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [pkg, setPkg] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [reviews, setReviews] = useState([])

  const [promptOpen, setPromptOpen] = useState(false)
  const [promptTarget, setPromptTarget] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true

    const load = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await getPackageById(id)

        if (active) setPkg(response.data)
      } catch (err) {
        console.error('Unable to load the package:', err)

        if (active) {
          setError(
            err.response?.status === 404
              ? 'This package could not be found.'
              : 'Unable to load this package. Please try again.'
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
  }, [id, retryCount])

  useEffect(() => {
    let active = true
    getPackageReviews(id)
      .then((items) => { if (active) setReviews(items) })
      .catch((err) => console.error('Unable to load package reviews:', err))
    return () => { active = false }
  }, [id])

  const askToRegister = (target) => {
    setPromptTarget(target)
    setPromptOpen(true)
  }

  const bookDeparture = (departureId) => {
    const target = `/packages/${id}/book?departure=${departureId}`

    if (!user) {
      askToRegister(target)
      return
    }

    if (user.role === 'teacher') {
      if (user.teacher_application_status !== 'approved') {
        setNotice('Your teacher account must be approved before booking student trips.')
        return
      }
      if (pkg?.group_type !== 'student_group') {
        setNotice('Teacher accounts can book student trips only.')
        return
      }
      navigate(target)
      return
    }

    if (user.role !== 'customer') {
      setNotice('This account cannot make customer bookings.')
      return
    }

    if (pkg?.group_type === 'student_group') {
      setNotice('Student trips can only be booked by approved teacher accounts.')
      return
    }

    navigate(target)
  }

  const scrollTo = (elementId) => {
    document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth' })
  }

  if (loading) {
    return (
      <div className="app">
        <Navbar />
        <p className="empty-message">Loading package...</p>
      </div>
    )
  }

  if (error || !pkg) {
    return (
      <div className="app">
        <Navbar />

        <main className="pk-page pk-center">
          <h2>Something went wrong</h2>
          <p>{error || 'This package could not be found.'}</p>

          <button
            type="button"
            className="pk-button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>

          <p>
            <Link to="/packages" className="pk-link">
              ← Back to all packages
            </Link>
          </p>
        </main>

        <Footer />
      </div>
    )
  }

  const info = pkg.destination_info || {}
  const departures = pkg.departures || []
  const highlights = splitLines(pkg.highlights)
  const inclusions = splitLines(pkg.inclusions)
  const exclusions = splitLines(pkg.exclusions)
  const price = formatPrice(pkg.starting_price)
  const isStudent = pkg.group_type === 'student_group'

  // The different guides leading the upcoming departures.
  const guides = []
  departures.forEach((departure) => {
    if (departure.guide && !guides.some((item) => item.id === departure.guide.id)) {
      guides.push(departure.guide)
    }
  })

  return (
    <div className="app">
      <Navbar />

      <main className="pk-detail">
        <section className="pk-hero">
          <img
            src={imageUrl(
              pkg.cover_image,
              'https://placehold.co/1400x600?text=Unknown+Roads'
            )}
            alt={pkg.name}
          />

          <div className="pk-hero-overlay">
            <Link to="/packages" className="pk-back">
              ← All packages
            </Link>

            <p className="pk-hero-tag">{tripLabel(pkg)}</p>
            <div className="pk-hero-title-row">
              <h1>{pkg.name}</h1>
              <SavePackageButton pkg={pkg} className="pk-save-detail" />
            </div>
            <p>
              {pkg.main_destination_name} · {pkg.duration_days} days /{' '}
              {pkg.duration_nights} nights
            </p>
          </div>
        </section>

        <section className="pk-summary">
          <div>
            <small>Duration</small>
            <strong>
              {pkg.duration_days}D / {pkg.duration_nights}N
            </strong>
          </div>

          {pkg.difficulty && (
            <div>
              <small>Difficulty</small>
              <strong>{DIFFICULTY_LABELS[pkg.difficulty]}</strong>
            </div>
          )}

          {pkg.start_point && (
            <div>
              <small>Starts from</small>
              <strong>{pkg.start_point.city}</strong>
            </div>
          )}

          {info.best_season && (
            <div>
              <small>Best season</small>
              <strong>{info.best_season}</strong>
            </div>
          )}

          <div>
            <small>Price</small>
            <strong>{price ? `From ${price}` : 'Coming soon'}</strong>
          </div>
        </section>

        <div className="pk-layout">
          <div className="pk-main">
            {notice && <div className="form-error" role="alert">{notice}</div>}

            {pkg.status === 'upcoming' && (
              <div className="pk-banner">
                Bookings for this trip are not open yet. Check back soon.
              </div>
            )}

            <section className="pk-block">
              <h2>About this trip</h2>
              <p className="pk-text">{pkg.description}</p>

              {highlights.length > 0 && (
                <>
                  <h3>Highlights</h3>
                  <ul className="pk-tick-list">
                    {highlights.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            {pkg.icebreaker_enabled && (
              <section className="pk-icebreaker">
                <h2>Meet your group first</h2>
                <p>
                  Every group trip begins with a relaxed{' '}
                  {pkg.icebreaker_minutes}-minute icebreaker meetup near the
                  pickup point, so you can get comfortable with your
                  fellow travellers before the journey starts. It is part of
                  Day 1 of the itinerary.
                </p>
              </section>
            )}

            {guides.length > 0 && (
              <section className="pk-block">
                <h2>Your local guide{guides.length > 1 ? 's' : ''}</h2>

                <div className="pk-guide-row">
                  {guides.map((guide) => (
                    <Link
                      key={guide.id}
                      to={`/guides/${guide.id}`}
                      className="pk-guide-mini"
                    >
                      <GuideAvatar guide={guide} size="large" />

                      <div>
                        <strong>
                          {guide.name}
                          {guide.is_verified && (
                            <span className="pk-verified">Verified</span>
                          )}
                        </strong>

                        <p className="pk-muted">
                          {guide.years_experience}{' '}
                          {guide.years_experience === 1 ? 'year' : 'years'} of
                          experience
                          {guide.languages ? ` · ${guide.languages}` : ''}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {pkg.itinerary?.length > 0 && (
              <section className="pk-block" id="itinerary">
                <h2>Day by day</h2>

                <ol className="pk-timeline">
                  {pkg.itinerary.map((day) => (
                    <li key={day.id}>
                      <span className="pk-day-number">Day {day.day_number}</span>

                      <div className="pk-day-body">
                        <h3>{day.title}</h3>

                        {day.image && (
                          <img
                            src={imageUrl(day.image)}
                            alt={day.title}
                            className="pk-day-image"
                          />
                        )}

                        {day.description && <p>{day.description}</p>}

                        {day.activities && (
                          <p>
                            <strong>Activities:</strong> {day.activities}
                          </p>
                        )}

                        <ul className="pk-facts">
                          {day.route && <li>Route: {day.route}</li>}

                          {day.distance_km && (
                            <li>
                              {day.distance_km} km
                              {day.drive_hours ? `, about ${day.drive_hours} hours` : ''}
                            </li>
                          )}

                          {day.overnight_place && (
                            <li>
                              Stay: {day.overnight_place}
                              {day.stay_type ? ` (${STAY_TYPE_LABELS[day.stay_type]})` : ''}
                            </li>
                          )}

                          {day.altitude_m && <li>Altitude: {day.altitude_m} m</li>}

                          {(day.breakfast_included ||
                            day.lunch_included ||
                            day.dinner_included) && (
                            <li>
                              Meals:{' '}
                              {[
                                day.breakfast_included && 'Breakfast',
                                day.lunch_included && 'Lunch',
                                day.dinner_included && 'Dinner',
                              ]
                                .filter(Boolean)
                                .join(', ')}
                            </li>
                          )}
                        </ul>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {(inclusions.length > 0 || exclusions.length > 0) && (
              <section className="pk-block pk-two-col">
                {inclusions.length > 0 && (
                  <div>
                    <h2>Included</h2>
                    <ul className="pk-tick-list">
                      {inclusions.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {exclusions.length > 0 && (
                  <div>
                    <h2>Not included</h2>
                    <ul className="pk-cross-list">
                      {exclusions.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            <section className="pk-block" id="departures">
              <h2>Departures and prices</h2>

              {departures.length === 0 ? (
                <p className="pk-muted">
                  No dates are open right now.{' '}
                  {pkg.status === 'scheduled'
                    ? 'Ask us a question below and we will help.'
                    : 'Check back soon.'}
                </p>
              ) : (
                <div className="pk-departures">
                  {departures.map((departure) => (
                    <DepartureCard
                      key={departure.id}
                      departure={departure}
                      pkg={pkg}
                      onBook={bookDeparture}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="pk-block">
              <h2>Know before you go</h2>

              <dl className="pk-info">
                {pkg.start_point && (
                  <>
                    <dt>Start point</dt>
                    <dd>
                      {pkg.start_point.name}, {pkg.start_point.city}
                      {pkg.start_point.code ? ` (${pkg.start_point.code})` : ''}
                      {pkg.start_point.notes && <span>{pkg.start_point.notes}</span>}
                    </dd>
                  </>
                )}

                {pkg.end_point && (
                  <>
                    <dt>Trip ends at</dt>
                    <dd>
                      {pkg.end_point.name}, {pkg.end_point.city}
                    </dd>
                  </>
                )}

                {info.how_to_reach && (
                  <>
                    <dt>How to reach</dt>
                    <dd>{info.how_to_reach}</dd>
                  </>
                )}

                {info.permit_info && (
                  <>
                    <dt>Permits</dt>
                    <dd>{info.permit_info}</dd>
                  </>
                )}

                {info.altitude_m && (
                  <>
                    <dt>Altitude</dt>
                    <dd>Up to about {info.altitude_m} m</dd>
                  </>
                )}

                {info.safety_notes && (
                  <>
                    <dt>Safety</dt>
                    <dd>{info.safety_notes}</dd>
                  </>
                )}
              </dl>

              <p className="pk-note">
                Getting to the start point is the traveller&apos;s own
                responsibility.
              </p>
            </section>

            <section className="pk-block">
              <h2>Booking and cancellation</h2>

              <ul className="pk-tick-list">
                <li>Bookings close {pkg.booking_cutoff_days} days before departure.</li>
                <li>
                  Cancel free of charge up to {pkg.cancellation_days_before} days
                  before departure for a {pkg.refund_percent}% refund.
                </li>
                {pkg.trip_mode === 'group' && pkg.min_travellers > 1 && (
                  <li>
                    A group departure needs at least {pkg.min_travellers}{' '}
                    travellers. If it is not reached, the trip is cancelled with
                    a full refund.
                  </li>
                )}
                {(pkg.min_age || pkg.max_age) && (
                  <li>
                    Age limits:{' '}
                    {pkg.min_age ? `from ${pkg.min_age}` : ''}
                    {pkg.min_age && pkg.max_age ? ' ' : ''}
                    {pkg.max_age ? `up to ${pkg.max_age}` : ''} years.
                  </li>
                )}
                {isStudent && (
                  <li>
                    Student trips are booked by a teacher, with one teacher for
                    every {pkg.students_per_teacher} students and an
                    authorisation letter from the school or college.
                  </li>
                )}
              </ul>
            </section>

            <section className="pk-block" id="reviews">
              <h2>Traveller reviews</h2>
              {reviews.length === 0 ? (
                <p>No reviews have been shared for this package yet.</p>
              ) : (
                <div className="pk-review-list">
                  {reviews.map((review) => (
                    <article key={review.id} className="pk-review-card">
                      <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}>
                        <strong>{review.customer_name}</strong>
                        <span aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</span>
                      </div>
                      <p>{review.feedback}</p>
                      {review.photos?.length > 0 && (
                        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                          {review.photos.map((photo) => <img key={photo.id} src={photo.image} alt="Traveller uploaded" style={{width:88,height:88,objectFit:'cover',borderRadius:8}} />)}
                        </div>
                      )}
                      <small>{new Date(review.created_at).toLocaleDateString()}</small>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <EnquiryForm
              pkg={pkg}
              user={user}
              onNeedAuth={() => askToRegister(`/packages/${id}`)}
            />
          </div>

          <aside className="pk-side">
            <p className="pk-side-label">
              {price ? 'Starting from' : 'Bookings'}
            </p>
            <p className="pk-side-price">{price || 'Opening soon'}</p>

            {pkg.next_departure_date && (
              <p className="pk-side-date">
                Next trip: {formatDate(pkg.next_departure_date)}
              </p>
            )}

            {departures.length > 0 && pkg.status === 'scheduled' && (
              <button
                type="button"
                className="pk-button pk-button-block"
                onClick={() => scrollTo('departures')}
              >
                See dates and book
              </button>
            )}

            {pkg.status === 'scheduled' && (
              <button
                type="button"
                className="pk-button pk-button-outline pk-button-block"
                onClick={() => scrollTo('enquiry')}
              >
                Ask a question
              </button>
            )}

            {!user && (
              <p className="pk-side-hint">
                You will be asked to create a free account when you book.
              </p>
            )}
          </aside>
        </div>
      </main>

      <AuthPrompt
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        returnTo={promptTarget}
      />

      <Footer />
    </div>
  )
}

export default PackageDetails
