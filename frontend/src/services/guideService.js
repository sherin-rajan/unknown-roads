import api from '../api/axios'

// Public guide pages
export const getGuides = (params = {}) =>
  api.get('packages/guides/', { params })

export const getGuideById = (id) => api.get(`packages/guides/${id}/`)

// Customers booking a guide on their own
export const createGuideBooking = (payload) =>
  api.post('packages/guide-bookings/', payload)

export const getMyGuideBookings = (params = {}) =>
  api.get('packages/my-guide-bookings/', { params })

export const cancelGuideBooking = (id) =>
  api.post(`packages/my-guide-bookings/${id}/cancel/`, {})
