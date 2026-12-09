import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Pagination from '../components/Pagination'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService'
import { formatDateTime } from '../utils/format'
import { useAuth } from '../context/AuthContext'

const PAGE_SIZE = 5

function Notifications() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [items, setItems] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await getNotifications({ page })
      setItems(response.data.results ?? [])
      setTotalCount(response.data.count ?? 0)
    } catch (err) {
      console.error('Unable to load notifications:', err)
      setError('Unable to load your notifications. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    load()
  }, [load])

  const openNotification = async (notification) => {
    if (!notification.is_read) {
      try {
        await markNotificationRead(notification.id)
      } catch (err) {
        console.error('Unable to mark as read:', err)
      }
    }

    if (notification.booking) {
      navigate(user?.role === 'manager' ? `/manager/bookings/${notification.booking}` : `/my-bookings/${notification.booking}`)
    } else if (notification.guide_booking) {
      navigate(user?.role === 'manager' ? '/manager/guides?tab=bookings' : '/my-guide-bookings')
    } else if (notification.package) {
      navigate(`/packages/${notification.package}`)
    } else {
      load()
    }
  }

  const markAll = async () => {
    try {
      await markAllNotificationsRead()
      await load()
    } catch (err) {
      console.error('Unable to mark all as read:', err)
      setError('Unable to update your notifications. Please try again.')
    }
  }

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page pk-narrow">
        <div className="pk-title-row">
          <h1>Notifications</h1>

          {items.some((item) => !item.is_read) && (
            <button type="button" className="pk-link-button" onClick={markAll}>
              Mark all as read
            </button>
          )}
        </div>

        {error ? (
          <p className="error-message">{error}</p>
        ) : loading ? (
          <p className="empty-message">Loading notifications...</p>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <h3>Nothing here yet</h3>
            <p>Updates about your bookings will show up here.</p>
          </div>
        ) : (
          <>
            <ul className="pk-list">
              {items.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    className={
                      notification.is_read
                        ? 'pk-list-item pk-list-button'
                        : 'pk-list-item pk-list-button pk-unread'
                    }
                    onClick={() => openNotification(notification)}
                  >
                    <div>
                      <h3>{notification.title}</h3>
                      <p>{notification.message}</p>
                      <small className="pk-muted">
                        {formatDateTime(notification.created_at)}
                      </small>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            <Pagination
              page={page}
              totalCount={totalCount}
              pageSize={PAGE_SIZE}
              onChange={setPage}
            />
          </>
        )}
      </main>

      <Footer />
    </div>
  )
}

export default Notifications
