import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
} from '../services/notificationService'
import { formatDateTime } from '../utils/format'
import { useAuth } from '../context/AuthContext'

function NotificationBell() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const wrapperRef = useRef(null)

  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)

  const refreshCount = useCallback(async () => {
    try {
      const response = await getUnreadCount()
      setCount(response.data.unread_count ?? 0)
    } catch (error) {
      console.error('Unable to load the unread count:', error)
    }
  }, [])

  // Check for new notifications now and then.
  useEffect(() => {
    refreshCount()

    const timer = setInterval(refreshCount, 60000)
    return () => clearInterval(timer)
  }, [refreshCount])

  // Close the panel when the user clicks elsewhere.
  useEffect(() => {
    if (!open) return undefined

    const handleClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  const togglePanel = async () => {
    const willOpen = !open
    setOpen(willOpen)

    if (!willOpen) return

    setLoading(true)

    try {
      const response = await getNotifications()
      setItems(response.data.results ?? [])
    } catch (error) {
      console.error('Unable to load notifications:', error)
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  const openNotification = async (notification) => {
    setOpen(false)

    if (!notification.is_read) {
      try {
        await markNotificationRead(notification.id)
      } catch (error) {
        console.error('Unable to mark as read:', error)
      }

      refreshCount()
    }

    if (notification.booking) {
      navigate(user?.role === 'manager' ? `/manager/bookings/${notification.booking}` : `/my-bookings/${notification.booking}`)
    } else if (notification.guide_booking) {
      navigate(user?.role === 'manager' ? '/manager/guides?tab=bookings' : '/my-guide-bookings')
    } else if (notification.package) {
      navigate(`/packages/${notification.package}`)
    }
  }

  return (
    <div className="pk-bell" ref={wrapperRef}>
      <button
        type="button"
        className="pk-bell-button"
        onClick={togglePanel}
        aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
        aria-expanded={open}
      >
        <span aria-hidden="true">🔔</span>

        {count > 0 && (
          <span className="pk-bell-badge">{count > 9 ? '9+' : count}</span>
        )}
      </button>

      {open && (
        <div className="pk-bell-panel">
          <p className="pk-bell-header">Notifications</p>

          {loading ? (
            <p className="pk-bell-empty">Loading...</p>
          ) : items.length === 0 ? (
            <p className="pk-bell-empty">You&apos;re all caught up.</p>
          ) : (
            <ul>
              {items.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    className={
                      notification.is_read
                        ? 'pk-bell-item'
                        : 'pk-bell-item pk-bell-unread'
                    }
                    onClick={() => openNotification(notification)}
                  >
                    <strong>{notification.title}</strong>
                    <span>{notification.message}</span>
                    <small>{formatDateTime(notification.created_at)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Link
            to="/notifications"
            className="pk-bell-footer"
            onClick={() => setOpen(false)}
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  )
}

export default NotificationBell
