import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'

function Navbar() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()

  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef(null)

  // Close the profile menu when clicking outside it
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  // Log out the current user
  const handleLogout = async () => {
    try {
      await logout()
      navigate('/', { replace: true })
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }

  // Get the dashboard page based on the user's role
  const dashboardPath = {
    customer: '/dashboard',
    manager: '/manager-dashboard',
    teacher: '/teacher-dashboard'
  }[user?.role]

  const isManager = user?.role === 'manager'
  const isTeacher = user?.role === 'teacher'

  // Generate initials for the profile avatar
  const initials = (
    (user?.first_name?.[0] || user?.username?.[0] || 'U') +
    (user?.last_name?.[0] || '')
  ).toUpperCase()

  return (
    <nav className={`navbar ${isManager ? 'manager-navbar' : ''} ${isTeacher ? 'teacher-navbar' : ''}`}>

      {/* Website logo */}
      <Link to={dashboardPath || '/'} className="logo">
        Unknown Roads<span>.</span>
      </Link>

      <div className="nav-links">

        {!loading && (
          user ? (
            <>

              {/* Navigation links for managers */}
              {isManager ? null : isTeacher ? (
                <>
                  <NavLink to="/teacher-dashboard">Institute Dashboard</NavLink>

                  {user.teacher_application_status === 'approved' && (
                    <>
                      <NavLink to="/teacher/student-trips">Student Trips</NavLink>
                      <NavLink to="/my-bookings">My Bookings</NavLink>
                    </>
                  )}
                </>
              ) : (
                /* Navigation links for customers */
                <>
                  <NavLink to="/">Home</NavLink>
                  <NavLink to="/packages">Packages</NavLink>
                  <NavLink to="/guides">Guides</NavLink>

                  {dashboardPath && (
                    <NavLink to={dashboardPath}>Dashboard</NavLink>
                  )}
                </>
              )}

              {/* Notifications */}
              <NotificationBell />

              {/* Profile menu */}
              <div className="profile-menu" ref={profileRef}>

                <button
                  type="button"
                  className="profile-avatar-button"
                  aria-label="Open profile menu"
                  aria-expanded={profileOpen}
                  onClick={() => setProfileOpen(!profileOpen)}
                >
                  {initials}
                </button>

                {profileOpen && (
                  <div className="profile-dropdown">

                    <div className="profile-dropdown-user">
                      <strong>
                        {user.first_name || user.username} {user.last_name || ''}
                      </strong>
                      <small>@{user.username}</small>
                    </div>

                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                    >
                      View Profile
                    </Link>

                    <Link
                      to="/change-password"
                      onClick={() => setProfileOpen(false)}
                    >
                      Change Password
                    </Link>

                    <button type="button" onClick={handleLogout}>
                      Sign Out
                    </button>

                  </div>
                )}
              </div>

            </>
          ) : (
            /* Navigation links for visitors */
            <>
              <Link to="/">Home</Link>
              <Link to="/packages">Packages</Link>
              <Link to="/guides">Guides</Link>
              <Link to="/login" className="nav-button">Login</Link>
              <Link to="/register" className="nav-button">Register</Link>
            </>
          )
        )}

      </div>
    </nav>
  )
}

export default Navbar
