import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer className="pk-footer">
      <div className="pk-footer-inner">
        <div>
          <p className="pk-footer-brand">
            Unknown Roads<span>.</span>
          </p>
          <p className="pk-footer-text">
            Small-group and private trips to the hidden corners of
            North East India, with local guides.
          </p>
        </div>

        <div>
          <p className="pk-footer-title">Explore</p>
          <Link to="/packages">All packages</Link>
          <Link to="/packages?trip_mode=private">Private trips</Link>
          <Link to="/packages?group_type=open_group">Group trips</Link>
          <Link to="/packages?group_type=student_group">Student trips</Link>
          <Link to="/guides">Local guides</Link>
        </div>

        <div>
          <p className="pk-footer-title">Your account</p>
          <Link to="/login">Log in</Link>
          <Link to="/register">Create an account</Link>
          <Link to="/my-bookings">My bookings</Link>
        </div>
      </div>

      <p className="pk-footer-copy">
        © {new Date().getFullYear()} Unknown Roads. Reaching the start point
        of a trip is the traveller&apos;s responsibility.
      </p>
    </footer>
  )
}

export default Footer
