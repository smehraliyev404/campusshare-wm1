import { apiRequest } from './client.js';

// One page of listings: { data, pagination }
// query holds the filters, e.g. { search, categoryId, providerId, page, limit }
export function getListings(query = {}) {
  return apiRequest('/listings', { query });
}

// One listing by id
export async function getListing(id) {
  const result = await apiRequest('/listings/' + id);
  return result.data;
}

// Create a listing. The backend sets the owner (from userId) and the active status.
export async function createListing(userId, body) {
  const result = await apiRequest('/listings', { method: 'POST', userId, body });
  return result.data;
}

// Change fields of my own listing, e.g. { status: 'inactive' }. Fields not in body stay the same.
export async function updateListing(userId, id, body) {
  const result = await apiRequest('/listings/' + id, { method: 'PATCH', userId, body });
  return result.data;
}

// The API has no real delete: DELETE sets the status to archived
export async function archiveListing(userId, id) {
  const result = await apiRequest('/listings/' + id, { method: 'DELETE', userId });
  return result.data;
}
