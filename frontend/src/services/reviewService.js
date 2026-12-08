import api from '../api/axios'

const listData = (data) => Array.isArray(data) ? data : (data?.results || [])

export const getMyReviews = async () => listData((await api.get('reviews/my-reviews/')).data)
export const createReview = async (formData) => (await api.post('reviews/my-reviews/', formData, { headers: { 'Content-Type': 'multipart/form-data' } })).data
export const getPackageReviews = async (packageId) => listData((await api.get(`reviews/packages/${packageId}/`)).data)
export const getFeaturedReviews = async () => listData((await api.get('reviews/featured/')).data)
export const getManagerReviews = async (params = {}) => listData((await api.get('reviews/manager/', { params })).data)
export const updateManagerReview = async (id, data) => (await api.patch(`reviews/manager/${id}/action/`, data)).data
