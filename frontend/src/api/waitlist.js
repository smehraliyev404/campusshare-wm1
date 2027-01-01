import { apiRequest } from './client.js'

// Join the waiting list for an active listing on dates without enough free units
export async function joinWaitlist(userId, body) {
  const result = await apiRequest('/waitlist', {
    method: 'POST',
    userId,
    body,
  })
  return result.data
}

// One page of waiting list entries: { data, pagination }
// role: 'consumer' (default, own entries) or 'provider' (entries on own listings)
export function getWaitlist(userId, query = {}) {
  return apiRequest('/waitlist', { userId, query })
}

// One waiting list entry visible to its consumer or the listing's provider
export async function getWaitlistEntry(userId, id) {
  const result = await apiRequest('/waitlist/' + id, { userId })
  return result.data
}

// Leave the list ({ status: 'left' }) or link a pending rental ({ status: 'requested', transactionId })
export async function updateWaitlistStatus(userId, id, body) {
  const result = await apiRequest('/waitlist/' + id + '/status', {
    method: 'PATCH',
    userId,
    body,
  })
  return result.data
}
