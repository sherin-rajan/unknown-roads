import api from '../api/axios'

const listData = (data) => Array.isArray(data) ? data : (data?.results || [])

export const getManagerPackages = async (params = {}) => listData((await api.get('packages/manager/', { params })).data)
export const getManagerPackage = async (id) => (await api.get(`packages/manager/${id}/`)).data
export const createManagerPackage = async (data) => (await api.post('packages/manager/', data)).data
export const updateManagerPackage = async (id, data) => (await api.patch(`packages/manager/${id}/`, data)).data
export const deleteManagerPackage = async (id) => api.delete(`packages/manager/${id}/`)

export const getManagerBookings = async (params = {}) => listData((await api.get('packages/manager/bookings/', { params })).data)
export const getManagerBooking = async (id) => (await api.get(`packages/manager/bookings/${id}/`)).data
export const updateManagerBookingStatus = async (id, booking_status) => (await api.patch(`packages/manager/bookings/${id}/status/`, { booking_status })).data
export const updateTravellerAttendance = async (bookingId, travellerId, attendance_status) => (await api.patch(`packages/manager/bookings/${bookingId}/travellers/${travellerId}/attendance/`, { attendance_status })).data
export const getManagerBookingProof = async (id) => {
  const tab = window.open('about:blank', '_blank')
  try {
    const response = await api.get(`packages/manager/bookings/${id}/proof/`, { responseType: 'blob' })
    const url = URL.createObjectURL(response.data)
    if (tab) tab.location.href = url
    else URL.revokeObjectURL(url)
  } catch (error) {
    if (tab) tab.close()
    throw error
  }
}

export const getManagerEnquiries = async (params = {}) => listData((await api.get('packages/manager/enquiries/', { params })).data)
export const getManagerEnquiry = async (id) => (await api.get(`packages/manager/enquiries/${id}/`)).data
export const updateManagerEnquiry = async (id, data) => (await api.patch(`packages/manager/enquiries/${id}/`, data)).data

export const getManagerGuides = async () => listData((await api.get('packages/manager/guides/')).data)
export const getManagerGuide = async (id) => (await api.get(`packages/manager/guides/${id}/`)).data
export const saveManagerGuide = async (id, data) => {
  const config = data instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {}
  const response = id
    ? await api.patch(`packages/manager/guides/${id}/`, data, config)
    : await api.post('packages/manager/guides/', data, config)
  return response.data
}
export const deleteManagerGuide = async (id) => api.delete(`packages/manager/guides/${id}/`)
export const getManagerGuideBookings = async (params = {}) => listData((await api.get('packages/manager/guide-bookings/', { params })).data)
export const updateManagerGuideBookingStatus = async (id, booking_status) => (await api.patch(`packages/manager/guide-bookings/${id}/status/`, { booking_status })).data

export const getDestinationsForManager = async () => {
  const first = (await api.get('destinations/')).data
  const all = listData(first)
  let page = 2
  while (first?.next && page < 20) {
    const next = (await api.get('destinations/', { params: { page } })).data
    all.push(...listData(next))
    if (!next?.next) break
    page += 1
  }
  return all
}
export const getPackageCategoriesForManager = async () => listData((await api.get('packages/categories/')).data)


export const getTeacherApplications = async (status = 'pending') =>
  listData((await api.get('accounts/manager/teacher-applications/', { params: { status } })).data)

export const reviewTeacherApplication = async (id, data) =>
  (await api.patch(`accounts/manager/teacher-applications/${id}/review/`, data)).data

export const downloadTeacherProof = async (id) => {
  const response = await api.get(`accounts/manager/teacher-applications/${id}/document/`, { responseType: 'blob' })
  const blobUrl = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = `teacher-proof-${id}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(blobUrl)
}


export const getManagerPackageDepartures = async (packageId) =>
  listData((await api.get(`packages/manager/${packageId}/departures/`)).data)

export const saveManagerPackageDeparture = async (packageId, departureId, data) => {
  const url = `packages/manager/${packageId}/departures/${departureId ? `${departureId}/` : ''}`
  const response = departureId ? await api.patch(url, data) : await api.post(url, data)
  return response.data
}

export const getGroupSizes = async () =>
  listData((await api.get('packages/group-sizes/')).data)
