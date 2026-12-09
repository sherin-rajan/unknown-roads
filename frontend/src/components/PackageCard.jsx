import { Link } from 'react-router-dom'
import SavePackageButton from './SavePackageButton'
import {
  DIFFICULTY_LABELS,
  formatDate,
  formatPrice,
  imageUrl,
  tripLabel,
} from '../utils/format'

function PackageCard({ pkg }) {
  const price = formatPrice(pkg.starting_price)
  const nextDate = formatDate(pkg.next_departure_date)

  return (
    <article className="pk-card">
      <div className="pk-card-image-wrap">
        <SavePackageButton pkg={pkg} />
        <Link to={`/packages/${pkg.id}`} className="pk-card-image-link">
        <img
          src={imageUrl(
            pkg.cover_image,
            'https://placehold.co/600x400?text=Package'
          )}
          alt={pkg.name}
          className="pk-card-image"
        />

        <span className="pk-card-tag">{tripLabel(pkg)}</span>

        {pkg.status === 'upcoming' && (
          <span className="pk-card-soon">Opening soon</span>
        )}
        </Link>
      </div>

      <Link to={`/packages/${pkg.id}`} className="pk-card-body">
        <p className="pk-card-place">{pkg.main_destination_name}</p>

        <h3>{pkg.name}</h3>

        <p className="pk-card-meta">
          {pkg.duration_days} days / {pkg.duration_nights} nights
          {pkg.difficulty ? ` · ${DIFFICULTY_LABELS[pkg.difficulty]}` : ''}
        </p>

        <div className="pk-chips">
          {pkg.categories?.map((category) => (
            <span key={category.id}>{category.name}</span>
          ))}

          {pkg.icebreaker_enabled && (
            <span className="pk-chip-accent">Icebreaker meetup</span>
          )}
        </div>

        <div className="pk-card-footer">
          {price ? (
            <p className="pk-card-price">
              <small>From</small> {price}
            </p>
          ) : (
            <p className="pk-card-price pk-muted">
              {pkg.status === 'upcoming'
                ? 'Dates coming soon'
                : 'No open departures'}
            </p>
          )}

          {nextDate && <p className="pk-card-date">Next trip: {nextDate}</p>}
        </div>
      </Link>
    </article>
  )
}

export default PackageCard
