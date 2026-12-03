import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getPackages } from '../services/packageService'
import { formatPrice } from '../utils/format'

// Shown on a destination page: the trips that visit this place.
function DestinationPackages({ destinationId }) {
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    const load = async () => {
      setLoading(true)

      try {
        const response = await getPackages({ destination: destinationId })

        if (active) setPackages(response.data.results ?? [])
      } catch (error) {
        console.error('Unable to load packages for this destination:', error)

        if (active) setPackages([])
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [destinationId])

  if (loading) {
    return <p className="pk-muted">Looking for trips...</p>
  }

  if (packages.length === 0) {
    return (
      <p className="pk-muted">
        No trips to this place yet. Browse all our packages instead.
      </p>
    )
  }

  return (
    <ul className="pk-mini-list">
      {packages.map((pkg) => (
        <li key={pkg.id}>
          <Link to={`/packages/${pkg.id}`}>
            <strong>{pkg.name}</strong>
            <span>
              {pkg.duration_days} days
              {pkg.starting_price
                ? ` · from ${formatPrice(pkg.starting_price)}`
                : ''}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default DestinationPackages
