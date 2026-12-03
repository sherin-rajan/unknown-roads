import api from '../api/axios'

// Public package pages
export const getPackages = (params = {}) => api.get('packages/', { params })

export const getPackageById = (id) => api.get(`packages/${id}/`)

export const getPackageCategories = () => api.get('packages/categories/')

// Enquiries (customers only)
export const createEnquiry = (packageId, data) =>
  api.post(`packages/${packageId}/enquiries/`, data)

export const getMyEnquiries = (params = {}) =>
  api.get('packages/my-enquiries/', { params })
