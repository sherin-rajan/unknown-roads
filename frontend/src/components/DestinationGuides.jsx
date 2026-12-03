import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getGuides } from '../services/guideService'
import { formatPrice } from '../utils/format'

// Shown on a destination page: guides who work in this place.
function DestinationGuides({ destinationId }) {
  const [guides, setGuides] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    const load = async () => {
      setLoading(true)

      try {
        const response = await getGuides({ destination: destinationId })

        if (active) setGuides(response.data.results ?? [])
      } catch (error) {
        console.error('Unable to load guides for this destination:', error)

        if (active) setGuides([])
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [destinationId])

  if (loading || guides.length === 0) return null

  return (
    <>
      <h3>Local guides</h3>

      <ul className="pk-mini-list">
        {guides.map((guide) => (
          <li key={guide.id}>
            <Link to={`/guides/${guide.id}`}>
              <strong>{guide.name}</strong>
              <span>
                {guide.years_experience} years · {formatPrice(guide.daily_rate)} per day
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

export default DestinationGuides
