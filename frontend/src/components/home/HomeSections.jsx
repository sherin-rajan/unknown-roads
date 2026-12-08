import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import {
  getPackageCategories,
  getPackages,
} from '../../services/packageService'
import { formatDate, formatPrice, toList } from '../../utils/format'
import { getGuides } from '../../services/guideService'
import GuideCard from '../GuideCard'
import PackageCard from '../PackageCard'
import { getFeaturedReviews } from '../../services/reviewService'

// Short promises under the hero image.
export function TrustStrip() {
  const items = [
    { title: 'Small groups', text: 'Groups of 10, 15 or 30, never a crowd' },
    { title: 'Local guides', text: 'People who know every road and story' },
    { title: 'Permits handled', text: 'We help with the paperwork' },
    { title: 'Clear refunds', text: 'Simple cancellation rules, no surprises' },
  ]

  return (
    <section className="pk-trust">
      {items.map((item) => (
        <div key={item.title} className="pk-trust-item">
          <strong>{item.title}</strong>
          <span>{item.text}</span>
        </div>
      ))}
    </section>
  )
}

// Featured packages and the next departures, from the same request.
export function HomePackages() {
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        const response = await getPackages()

        if (active) setPackages(response.data.results ?? [])
      } catch (error) {
        console.error('Unable to load packages for the home page:', error)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [])

  const featured = packages.slice(0, 3)

  const upcoming = packages
    .filter((pkg) => pkg.next_departure_date)
    .sort((a, b) => a.next_departure_date.localeCompare(b.next_departure_date))
    .slice(0, 4)

  if (loading) {
    return (
      <section className="pk-section">
        <p className="empty-message">Loading trips...</p>
      </section>
    )
  }

  if (packages.length === 0) return null

  return (
    <>
      <section className="pk-section" id="packages">
        <div className="pk-section-heading">
          <div>
            <p className="section-label">READY TO BOOK</p>
            <h2>Featured trips</h2>
          </div>

          <Link to="/packages" className="pk-link">
            View all packages →
          </Link>
        </div>

        <div className="pk-grid">
          {featured.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} />
          ))}
        </div>
      </section>

      {upcoming.length > 0 && (
        <section className="pk-section pk-section-tint">
          <div className="pk-section-heading">
            <div>
              <p className="section-label">LEAVING SOON</p>
              <h2>Upcoming departures</h2>
            </div>
          </div>

          <ul className="pk-departure-list">
            {upcoming.map((pkg) => (
              <li key={pkg.id}>
                <Link to={`/packages/${pkg.id}`}>
                  <span className="pk-departure-date">
                    {formatDate(pkg.next_departure_date)}
                  </span>
                  <span className="pk-departure-name">{pkg.name}</span>
                  <span className="pk-departure-price">
                    from {formatPrice(pkg.starting_price)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

// Ways to travel and trip styles.
export function TripTypes() {
  const [styles, setStyles] = useState([])

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        const response = await getPackageCategories()

        if (active) setStyles(toList(response.data))
      } catch (error) {
        console.error('Unable to load trip styles:', error)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [])

  const types = [
    {
      title: 'Private trips',
      text: 'Solo, as a couple or with family. Your own vehicle and guide, at your pace.',
      to: '/packages?trip_mode=private',
    },
    {
      title: 'Group trips',
      text: 'Travel with like-minded strangers. We start with a relaxed icebreaker meetup.',
      to: '/packages?group_type=open_group',
    },
    {
      title: 'Student trips',
      text: 'Supervised trips for schools and colleges, booked by a teacher.',
      to: '/packages?group_type=student_group',
    },
  ]

  return (
    <section className="pk-section">
      <div className="pk-section-heading">
        <div>
          <p className="section-label">CHOOSE YOUR WAY</p>
          <h2>Find the trip that suits you</h2>
        </div>
      </div>

      <div className="pk-type-grid">
        {types.map((type) => (
          <Link key={type.title} to={type.to} className="pk-type-card">
            <h3>{type.title}</h3>
            <p>{type.text}</p>
            <span>Explore →</span>
          </Link>
        ))}
      </div>

      {styles.length > 0 && (
        <div className="pk-style-row">
          <span>Or pick a style:</span>

          {styles.map((style) => (
            <Link key={style.id} to={`/packages?category=${style.id}`}>
              {style.name}
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

export function HowItWorks() {
  const steps = [
    { title: 'Pick a trip', text: 'Browse packages, itineraries and dates.' },
    { title: 'Send your booking', text: 'Choose your departure and add traveller details.' },
    { title: 'We approve it', text: 'We confirm availability, usually within a day.' },
    { title: 'Pack and go', text: 'Meet at the start point and enjoy the journey.' },
  ]

  return (
    <section className="pk-section pk-section-tint">
      <div className="pk-section-heading">
        <div>
          <p className="section-label">SIMPLE STEPS</p>
          <h2>How it works</h2>
        </div>
      </div>

      <ol className="pk-steps">
        {steps.map((step, index) => (
          <li key={step.title}>
            <span className="pk-step-number">{index + 1}</span>
            <strong>{step.title}</strong>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function FinalCta() {
  const { user, loading } = useAuth()

  if (loading) return null

  return (
    <section className="pk-cta">
      <h2>Ready for the road less travelled?</h2>

      <p>
        {user
          ? 'Pick your next trip and send your booking in a few minutes.'
          : 'Create a free account to book trips, save your plans and track every booking.'}
      </p>

      <div className="pk-cta-actions">
        {!user && (
          <Link to="/register" className="pk-button pk-button-light">
            Create free account
          </Link>
        )}

        <Link to="/packages" className="pk-button pk-button-outline-light">
          Browse packages
        </Link>
      </div>
    </section>
  )
}

// A few guides on the home page.
export function GuidesTeaser() {
  const [guides, setGuides] = useState([])

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        const response = await getGuides()

        if (active) setGuides((response.data.results ?? []).slice(0, 3))
      } catch (error) {
        console.error('Unable to load guides for the home page:', error)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [])

  if (guides.length === 0) return null

  return (
    <section className="pk-section pk-section-tint">
      <div className="pk-section-heading">
        <div>
          <p className="section-label">LOCAL EXPERTS</p>
          <h2>Travel with someone who knows the road</h2>
        </div>

        <Link to="/guides" className="pk-link">
          Meet all guides →
        </Link>
      </div>

      <div className="pk-guide-list">
        {guides.map((guide) => (
          <GuideCard key={guide.id} guide={guide} />
        ))}
      </div>
    </section>
  )
}


export function FeaturedReviews() {
  const [reviews, setReviews] = useState([])
  useEffect(() => { getFeaturedReviews().then(setReviews).catch(error => console.error('Unable to load featured reviews:', error)) }, [])
  if (!reviews.length) return null
  return <section className="pk-section pk-section-tint"><div className="pk-section-heading"><div><p className="section-label">TRAVELLER EXPERIENCES</p><h2>What our travellers say</h2></div></div><div className="pk-grid">{reviews.map(review => <article key={review.id} className="pk-card" style={{padding:18}}><p className="section-label">{review.package_name}</p><h3>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</h3><p>{review.feedback}</p>{review.photos?.[0]&&<img src={review.photos[0].image} alt="Traveller review" style={{width:'100%',height:180,objectFit:'cover',borderRadius:10}}/>}<small>— {review.customer_name}</small></article>)}</div></section>
}
