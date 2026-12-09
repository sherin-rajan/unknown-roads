import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'

function Navbar() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef(null)

  useEffect(() => {
    const close = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const handleLogout = async () => {
    try { await logout(); navigate('/', { replace: true }) }
    catch (error) { console.error('Logout failed:', error) }
  }

  const dashboardPath = { customer: '/dashboard', manager: '/manager-dashboard', teacher: '/teacher-dashboard' }[user?.role]
  const isManager = user?.role === 'manager'
  const isTeacher = user?.role === 'teacher'
  const initials = `${user?.first_name?.[0] || user?.username?.[0] || 'U'}${user?.last_name?.[0] || ''}`.toUpperCase()

  return <nav className={`navbar ${isManager ? 'manager-navbar' : ''} ${isTeacher ? 'teacher-navbar' : ''}`}>
    <Link to={dashboardPath || '/'} className="logo">Unknown Roads<span>.</span></Link>
    <div className="nav-links">
      {!loading && (user ? <>
        {isManager ? <>
          <Link to="/manager-dashboard">Dashboard</Link>
          <Link to="/manager/packages">Packages</Link>
          <Link to="/manager/bookings">Bookings</Link>
          <Link to="/manager/reviews">Reviews</Link>
          <Link to="/manager/enquiries">Enquiries</Link>
          <Link to="/manager/guides">Guides</Link>
          <Link to="/manager/teacher-verifications">Teacher Verification</Link>
        </> : isTeacher ? <>
          <Link to="/teacher-dashboard">Institute Dashboard</Link>
          {user.teacher_application_status === 'approved' && <>
            <Link to="/teacher/student-trips">Student Trips</Link>
            <Link to="/my-bookings">My Bookings</Link>
          </>}
        </> : <>
          <Link to="/">Home</Link>
          <Link to="/packages">Packages</Link>
          <Link to="/guides">Guides</Link>
          {dashboardPath && <Link to={dashboardPath}>Dashboard</Link>}
          {user.role === 'customer' && <><Link to="/my-bookings">My Bookings</Link><Link to="/my-reviews">My Reviews</Link><Link to="/saved-packages">Saved Packages</Link></>}
        </>}
        <NotificationBell />
        <div className="profile-menu" ref={profileRef}>
          <button type="button" className="profile-avatar-button" aria-label="Open profile menu" aria-expanded={profileOpen} onClick={() => setProfileOpen(v => !v)}>{initials}</button>
          {profileOpen && <div className="profile-dropdown">
            <div className="profile-dropdown-user"><strong>{user.first_name || user.username} {user.last_name || ''}</strong><small>@{user.username}</small></div>
            <Link to="/profile" onClick={() => setProfileOpen(false)}>View Profile</Link>
            <Link to="/change-password" onClick={() => setProfileOpen(false)}>Change Password</Link>
            <button type="button" onClick={handleLogout}>Sign Out</button>
          </div>}
        </div>
      </> : <><Link to="/">Home</Link><Link to="/packages">Packages</Link><Link to="/guides">Guides</Link><Link to="/login" className="nav-button">Login</Link><Link to="/register" className="nav-button">Register</Link></>)}
    </div>
  </nav>
}
export default Navbar
