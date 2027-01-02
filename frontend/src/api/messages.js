import { apiRequest } from './client.js'

// Start a new conversation about a listing or transaction, or return the existing one
export async function startConversation(userId, body) {
  const result = await apiRequest('/conversations', {
    method: 'POST',
    userId,
    body,
  })
  return result.data
}

// One page of the current user's conversations: { data, pagination }
export function getConversations(userId, query = {}) {
  return apiRequest('/conversations', { userId, query })
}

// Total unread message count across all conversations for the current user
export async function getUnreadCount(userId) {
  const result = await apiRequest('/conversations/unread-count', { userId })
  return result.data
}

// One conversation visible to its two participants
export async function getConversation(userId, id) {
  const result = await apiRequest('/conversations/' + id, { userId })
  return result.data
}

// Chronological list of messages (oldest first) inside one conversation
export async function getMessages(userId, id) {
  const result = await apiRequest('/conversations/' + id + '/messages', { userId })
  return result.data
}

// Send a new message in a conversation
export async function sendMessage(userId, id, text) {
  const result = await apiRequest('/conversations/' + id + '/messages', {
    method: 'POST',
    userId,
    body: { text },
  })
  return result.data
}

// Mark all unread messages from the other participant in this conversation as read
export async function markConversationRead(userId, id) {
  const result = await apiRequest('/conversations/' + id + '/read', {
    method: 'PATCH',
    userId,
  })
  return result.data
}
