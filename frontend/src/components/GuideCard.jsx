import { Link } from 'react-router-dom'
import GuideAvatar from './GuideAvatar'
import { formatPrice } from '../utils/format'

function GuideCard({ guide }) {
  const places = (guide.destinations || []).map((place) => place.name).join(', ')

  return (
    <Link to={`/guides/${guide.id}`} className="pk-guide-card">
      <GuideAvatar guide={guide} size="large" />

      <div className="pk-guide-card-body">
        <h3>
          {guide.name}
          {guide.is_verified && <span className="pk-verified">Verified</span>}
        </h3>

        {places && <p className="pk-card-place">{places}</p>}

        <p className="pk-muted">
          {guide.years_experience} {guide.years_experience === 1 ? 'year' : 'years'} of
          experience
          {guide.languages ? ` · ${guide.languages}` : ''}
        </p>

        <p className="pk-guide-rate">
          {formatPrice(guide.daily_rate)} <small>per day</small>
        </p>
      </div>
    </Link>
  )
}

export default GuideCard
