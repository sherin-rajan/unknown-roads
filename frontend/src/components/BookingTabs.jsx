import { Link } from 'react-router-dom'

// Switch between trip bookings and guide bookings.
function BookingTabs({ active, showGuides = true }) {
  return (
    <nav className="pk-tabs" aria-label="Booking types">
      <Link
        to="/my-bookings"
        className={active === 'trips' ? 'pk-tab pk-tab-active' : 'pk-tab'}
      >
        Trips
      </Link>

      {showGuides && (
        <Link
          to="/my-guide-bookings"
          className={active === 'guides' ? 'pk-tab pk-tab-active' : 'pk-tab'}
        >
          Guides
        </Link>
      )}
    </nav>
  )
}

export default BookingTabs
