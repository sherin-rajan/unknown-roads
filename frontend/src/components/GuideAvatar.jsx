import { imageUrl } from '../utils/format'

// A round photo, or the first letter of the name when there is no photo.
function GuideAvatar({ guide, size = 'medium' }) {
  const className = `pk-avatar pk-avatar-${size}`

  if (guide.photo) {
    return (
      <img src={imageUrl(guide.photo)} alt={guide.name} className={className} />
    )
  }

  return (
    <span className={`${className} pk-avatar-letter`} aria-hidden="true">
      {guide.name.charAt(0).toUpperCase()}
    </span>
  )
}

export default GuideAvatar
