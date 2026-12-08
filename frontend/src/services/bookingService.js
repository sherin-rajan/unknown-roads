import api from '../api/axios'

export const createBooking = (payload) => api.post('packages/bookings/', payload)

export const getMyBookings = (params = {}) =>
  api.get('packages/my-bookings/', { params })

export const getBooking = (id) => api.get(`packages/my-bookings/${id}/`)

export const cancelBooking = (id) =>
  api.post(`packages/my-bookings/${id}/cancel/`, {})

// Student trips: upload the school or college authorisation letter.
export const uploadProof = (id, file) => {
  const formData = new FormData()
  formData.append('file', file)

  return api.post(`packages/my-bookings/${id}/proof/`, formData)
}

// Opens the uploaded letter (a protected file) in a new tab.
export const viewProof = async (id) => {
  const response = await api.get(`packages/my-bookings/${id}/proof/`, {
    responseType: 'blob',
  })

  const url = URL.createObjectURL(response.data)
  window.open(url, '_blank', 'noopener')
}

// Demo payment for approved student-trip bookings.
export const completeDemoPayment = (id) =>
  api.post(`packages/my-bookings/${id}/demo-payment/`, {})
