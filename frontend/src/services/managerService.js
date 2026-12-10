import api from '../api/axios'

// Handle both paginated and non-paginated API responses.
const listData = (data) => {
  return Array.isArray(data) ? data : (data?.results || [])
}

// Package management
export const getManagerPackages = async (params = {}) => {
  const response = await api.get('packages/manager/', { params })
  return listData(response.data)
}

export const getManagerPackage = async (id) => {
  const response = await api.get(`packages/manager/${id}/`)
  return response.data
}

export const createManagerPackage = async (data) => {
  const response = await api.post('packages/manager/', data)
  return response.data
}

export const updateManagerPackage = async (id, data) => {
  const response = await api.patch(`packages/manager/${id}/`, data)
  return response.data
}

export const deleteManagerPackage = async (id) => {
  return api.delete(`packages/manager/${id}/`)
}

// Package departures
export const getManagerPackageDepartures = async (packageId) => {
  const response = await api.get(
    `packages/manager/${packageId}/departures/`
  )

  return listData(response.data)
}

export const saveManagerPackageDeparture = async (
  packageId,
  departureId,
  data
) => {
  const url = `packages/manager/${packageId}/departures/${
    departureId ? `${departureId}/` : ''
  }`

  const response = departureId
    ? await api.patch(url, data)
    : await api.post(url, data)

  return response.data
}

// Group sizes and package categories
export const getGroupSizes = async () => {
  const response = await api.get('packages/group-sizes/')
  return listData(response.data)
}

export const getPackageCategoriesForManager = async () => {
  const response = await api.get('packages/categories/')
  return listData(response.data)
}

// Booking management
export const getManagerBookings = async (params = {}) => {
  const response = await api.get('packages/manager/bookings/', { params })
  return listData(response.data)
}

export const getManagerBooking = async (id) => {
  const response = await api.get(`packages/manager/bookings/${id}/`)
  return response.data
}

export const updateManagerBookingStatus = async (id, booking_status) => {
  const response = await api.patch(
    `packages/manager/bookings/${id}/status/`,
    { booking_status }
  )

  return response.data
}

export const updateTravellerAttendance = async (
  bookingId,
  travellerId,
  attendance_status
) => {
  const response = await api.patch(
    `packages/manager/bookings/${bookingId}/travellers/${travellerId}/attendance/`,
    { attendance_status }
  )

  return response.data
}

export const getManagerBookingProof = async (id) => {
  const tab = window.open('about:blank', '_blank')

  try {
    const response = await api.get(
      `packages/manager/bookings/${id}/proof/`,
      { responseType: 'blob' }
    )

    const url = URL.createObjectURL(response.data)

    if (tab) {
      tab.location.href = url
    } else {
      URL.revokeObjectURL(url)
    }
  } catch (error) {
    if (tab) tab.close()
    throw error
  }
}

// Enquiry management
export const getManagerEnquiries = async (params = {}) => {
  const response = await api.get(
    'packages/manager/enquiries/',
    { params }
  )

  return listData(response.data)
}

export const getManagerEnquiry = async (id) => {
  const response = await api.get(`packages/manager/enquiries/${id}/`)
  return response.data
}

export const updateManagerEnquiry = async (id, data) => {
  const response = await api.patch(
    `packages/manager/enquiries/${id}/`,
    data
  )

  return response.data
}

// Guide management
export const getManagerGuides = async () => {
  const response = await api.get('packages/manager/guides/')
  return listData(response.data)
}

export const getManagerGuide = async (id) => {
  const response = await api.get(`packages/manager/guides/${id}/`)
  return response.data
}

export const saveManagerGuide = async (id, data) => {
  const config =
    data instanceof FormData
      ? { headers: { 'Content-Type': 'multipart/form-data' } }
      : {}

  const response = id
    ? await api.patch(`packages/manager/guides/${id}/`, data, config)
    : await api.post('packages/manager/guides/', data, config)

  return response.data
}

export const deleteManagerGuide = async (id) => {
  return api.delete(`packages/manager/guides/${id}/`)
}

// Guide booking management
export const getManagerGuideBookings = async (params = {}) => {
  const response = await api.get(
    'packages/manager/guide-bookings/',
    { params }
  )

  return listData(response.data)
}

export const updateManagerGuideBookingStatus = async (
  id,
  booking_status
) => {
  const response = await api.patch(
    `packages/manager/guide-bookings/${id}/status/`,
    { booking_status }
  )

  return response.data
}

// Destination management
export const getDestinationsForManager = async () => {
  const first = (await api.get('destinations/')).data
  const all = listData(first)

  let page = 2

  while (first?.next && page < 20) {
    const next = (await api.get('destinations/', {
      params: { page }
    })).data

    all.push(...listData(next))

    if (!next?.next) break

    page += 1
  }

  return all
}

// Teacher application management
export const getTeacherApplications = async (status = 'pending') => {
  const response = await api.get(
    'accounts/manager/teacher-applications/',
    { params: { status } }
  )

  return listData(response.data)
}

export const reviewTeacherApplication = async (id, data) => {
  const response = await api.patch(
    `accounts/manager/teacher-applications/${id}/review/`,
    data
  )

  return response.data
}

export const downloadTeacherProof = async (id) => {
  const response = await api.get(
    `accounts/manager/teacher-applications/${id}/document/`,
    { responseType: 'blob' }
  )

  const blobUrl = URL.createObjectURL(response.data)
  const link = document.createElement('a')

  link.href = blobUrl
  link.download = `teacher-proof-${id}`

  document.body.appendChild(link)
  link.click()
  link.remove()

  URL.revokeObjectURL(blobUrl)
}
