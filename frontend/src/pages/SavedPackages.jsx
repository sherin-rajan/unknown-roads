import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { getSavedPackages, unsavePackage } from '../services/packageService'
import { formatDate, formatPrice, imageUrl } from '../utils/format'

function SavedPackages() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [removingId, setRemovingId] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await getSavedPackages()
      setItems(response.data.results ?? response.data)
    } catch (err) {
      console.error('Unable to load saved packages:', err)
      setError('Unable to load your saved packages. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const removeSavedPackage = async (packageId) => {
    setRemovingId(packageId)
    setError('')
    try {
      await unsavePackage(packageId)
      setItems((current) =>
        current.filter((item) => item.package_details.id !== packageId)
      )
    } catch (err) {
      console.error('Unable to remove saved package:', err)
      setError('Unable to remove this package. Please try again.')
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <div className="app">
      <Navbar />
      <main className="pk-page saved-packages-page">
        <header className="pk-page-header">
          <p className="section-label">YOUR TRAVEL COLLECTION</p>
          <h1>Saved Packages</h1>
          <p>Keep track of the trips you are interested in and their booking deadlines.</p>
        </header>

        {error && <div className="form-error">{error}</div>}

        {loading ? (
          <p className="empty-message">Loading your saved packages...</p>
        ) : items.length === 0 ? (
          <section className="saved-packages-empty">
            <div className="saved-packages-empty-icon">♡</div>
            <h2>No saved packages yet</h2>
            <p>Save a package using the heart icon and it will appear here.</p>
            <Link to="/packages" className="pk-button">Explore Packages</Link>
          </section>
        ) : (
          <section className="saved-packages-grid">
            {items.map((item) => {
              const pkg = item.package_details
              const nextDeparture =
                item.departures?.find((departure) =>
                  departure.is_booking_open && departure.availability_status === 'available'
                ) || item.departures?.[0]
              return (
                <article className="saved-package-card" key={item.id}>
                  <Link to={`/packages/${pkg.id}`} className="saved-package-image">
                    <img
                      src={imageUrl(pkg.cover_image, 'https://placehold.co/600x400?text=Package')}
                      alt={pkg.name}
                    />
                  </Link>
                  <div className="saved-package-content">
                    <p className="saved-package-destination">{pkg.main_destination_name}</p>
                    <h2><Link to={`/packages/${pkg.id}`}>{pkg.name}</Link></h2>
                    <p className="saved-package-price">
                      {pkg.starting_price ? `From ${formatPrice(pkg.starting_price)}` : 'No open departures'}
                    </p>

                    {nextDeparture ? (
                      <div className="saved-package-deadline">
                        <p>Next departure: <strong>{formatDate(nextDeparture.start_date)}</strong></p>
                        <p>
                          Booking deadline:{' '}
                          <strong>{formatDate(nextDeparture.booking_closes_on)}</strong>
                        </p>
                        <span className={nextDeparture.is_booking_open ? 'saved-open' : 'saved-closed'}>
                          {nextDeparture.is_booking_open && nextDeparture.availability_status === 'available'
                            ? 'Booking open'
                            : nextDeparture.availability_status === 'full'
                              ? 'Fully booked'
                              : 'Bookings closed'}
                        </span>
                      </div>
                    ) : (
                      <p className="pk-muted">No upcoming departures currently available.</p>
                    )}

                    <div className="saved-package-actions">
                      <Link to={`/packages/${pkg.id}`} className="pk-button">View Package</Link>
                      <button
                        type="button"
                        className="pk-button pk-button-outline"
                        disabled={removingId === pkg.id}
                        onClick={() => removeSavedPackage(pkg.id)}
                      >
                        {removingId === pkg.id ? 'Removing...' : 'Remove'}
                      </button>
                    </div>
                    {item.departures?.length > 1 && (
                      <details className="saved-other-departures">
                        <summary>View all departure dates ({item.departures.length})</summary>
                        {item.departures.slice(1).map((departure) => (
                          <p key={departure.id}>
                            {formatDate(departure.start_date)} · Deadline: {formatDate(departure.booking_closes_on)}
                          </p>
                        ))}
                      </details>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default SavedPackages
