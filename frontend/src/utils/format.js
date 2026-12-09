// Small helpers shared by the package and booking pages.

const BACKEND_ORIGIN = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'
).replace(/\/api\/?$/, '')

// Turn an image path from the API into a full address.
export function imageUrl(path, fallback = '') {
  if (!path) return fallback
  if (/^https?:\/\//i.test(path)) return path
  return `${BACKEND_ORIGIN}${path}`
}

// Paginated endpoints return { results: [...] }; plain ones return an array.
export function toList(data) {
  if (Array.isArray(data)) return data
  return data?.results ?? []
}

export function formatPrice(value) {
  if (value === null || value === undefined || value === '') return ''

  const number = Number(value)
  if (Number.isNaN(number)) return ''

  return `₹${number.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

function toDate(value) {
  if (!value) return null

  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value)

  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value) {
  const date = toDate(value)
  if (!date) return ''

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(value) {
  const date = toDate(value)
  if (!date) return ''

  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// "08:30:00" -> "08:30"
export function formatTime(value) {
  return value ? String(value).slice(0, 5) : ''
}

// Text such as "5h 20m left" for a hold or payment window.
export function timeLeftText(expiresAt, now) {
  const date = toDate(expiresAt)
  if (!date) return ''

  const minutes = Math.floor((date.getTime() - now) / 60000)

  if (minutes <= 0) return 'ended'

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  return hours > 0 ? `${hours}h ${rest}m left` : `${rest}m left`
}

export function splitLines(text) {
  if (!text) return []

  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

export const DIFFICULTY_LABELS = {
  easy: 'Easy',
  moderate: 'Moderate',
  challenging: 'Challenging',
}

export const TRAVELLER_TYPE_LABELS = {
  solo: 'Solo',
  couple: 'Couple',
  family: 'Family',
}

export const VEHICLE_LABELS = {
  two_wheeler: 'Two-wheeler',
  auto: 'Auto',
  car: 'Car',
}

export const STAY_TYPE_LABELS = {
  homestay: 'Homestay',
  hotel: 'Hotel',
  guesthouse: 'Guesthouse',
  camp: 'Camp',
  none: 'No overnight stay',
}

export const STATUS_LABELS = {
  pending: 'Waiting for approval',
  awaiting_payment: 'Approved - payment due',
  confirmed: 'Confirmed',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  completed: 'Completed',
  expired: 'Expired',
}

export function tripLabel(pkg) {
  if (pkg.trip_mode === 'private') return 'Private trip'
  if (pkg.group_type === 'student_group') return 'Student group trip'
  return 'Stranger group trip'
}

export function humanise(text) {
  if (!text) return ''
  const spaced = String(text).replace(/_/g, ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

// Turn an API error into one readable sentence.
export function extractError(
  error,
  fallback = 'Something went wrong. Please try again.'
) {
  if (!error?.response) {
    return error?.message === 'Network Error'
      ? 'Cannot reach the server. Please check your connection.'
      : fallback
  }

  const data = error.response.data
  const messages = []

  const collect = (value, label) => {
    if (typeof value === 'string') {
      messages.push(label ? `${label}: ${value}` : value)
    } else if (Array.isArray(value)) {
      value.forEach((item) => collect(item, label))
    } else if (value && typeof value === 'object') {
      Object.entries(value).forEach(([key, item]) => {
        const hidden = key === 'detail' || key === 'non_field_errors'
        collect(item, hidden ? '' : humanise(key))
      })
    }
  }

  collect(data, '')

  return messages.length > 0 ? messages.join(' ') : fallback
}
