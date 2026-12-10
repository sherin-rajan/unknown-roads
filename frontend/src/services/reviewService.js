import api from '../api/axios'

// Handle both paginated and non-paginated API responses.
const listData = (data) => {
  return Array.isArray(data) ? data : (data?.results || [])
}

// Customer reviews
export const getMyReviews = async () => {
  const response = await api.get('reviews/my-reviews/')
  return listData(response.data)
}

export const createReview = async (formData) => {
  const response = await api.post(
    'reviews/my-reviews/',
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    }
  )

  return response.data
}

// Public package reviews
export const getPackageReviews = async (packageId) => {
  const response = await api.get(`reviews/packages/${packageId}/`)
  return listData(response.data)
}

export const getFeaturedReviews = async () => {
  const response = await api.get('reviews/featured/')
  return listData(response.data)
}

// Manager review management
export const getManagerReviews = async (params = {}) => {
  const response = await api.get('reviews/manager/', { params })
  return listData(response.data)
}

export const updateManagerReview = async (id, data) => {
  const response = await api.patch(
    `reviews/manager/${id}/action/`,
    data
  )

  return response.data
}
