import { apiRequest } from './client.js'

// One page of reviews: { data, pagination }
// query holds optional filters, e.g. { listingId, providerId, authorId, transactionId, rating, page, limit }
export function getReviews(query = {}) {
  return apiRequest('/reviews', { query })
}

// All matching reviews across every page, used for accurate averages and distributions
export async function getAllReviews(query = {}) {
  const reviews = []
  let page = 1
  let hasNextPage = true
  while (hasNextPage) {
    const result = await getReviews({ ...query, page, limit: 100 })
    reviews.push(...result.data)
    hasNextPage = result.pagination.hasNextPage
    page = page + 1
  }
  return reviews
}

// Create a new review for a completed transaction (consumer only, one per transaction)
export async function createReview(userId, body) {
  const result = await apiRequest('/reviews', {
    method: 'POST',
    userId,
    body,
  })
  return result.data
}

// Update an existing review owned by the current user
export async function updateReview(userId, reviewId, body) {
  const result = await apiRequest('/reviews/' + reviewId, {
    method: 'PATCH',
    userId,
    body,
  })
  return result.data
}
