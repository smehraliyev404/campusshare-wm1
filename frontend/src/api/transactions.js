import { apiRequest } from './client.js'

// One page of the current user's transactions: { data, pagination }
export function getTransactions(userId, query = {}) {
  return apiRequest('/transactions', { userId, query })
}

// One transaction belonging to the current user (consumer or provider)
export async function getTransaction(userId, id) {
  const result = await apiRequest('/transactions/' + id, { userId })
  return result.data
}

// Create a pending rental request for the selected consumer
export async function createTransaction(userId, body) {
  const result = await apiRequest('/transactions', {
    method: 'POST',
    userId,
    body,
  })
  return result.data
}

// Transition a transaction to a new status with an optional reason
export async function updateTransactionStatus(userId, id, status, reason) {
  const trimmedReason = typeof reason === 'string' && reason.trim() ? reason.trim() : null
  const result = await apiRequest('/transactions/' + id + '/status', {
    method: 'PATCH',
    userId,
    body: {
      status,
      reason: trimmedReason,
    },
  })
  return result.data
}
