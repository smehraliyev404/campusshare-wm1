import { apiRequest } from './client.js';

// All availability periods for one listing (not paginated)
export async function getAvailability(listingId) {
  const result = await apiRequest('/listings/' + listingId + '/availability');
  return result.data;
}

// Create a new availability period for a provider-owned listing
export async function createAvailability(userId, listingId, body) {
  const result = await apiRequest('/listings/' + listingId + '/availability', {
    method: 'POST',
    userId,
    body,
  });
  return result.data;
}

// Update an existing availability period (dates, capacity, or status)
export async function updateAvailability(userId, periodId, body) {
  const result = await apiRequest('/availability/' + periodId, {
    method: 'PATCH',
    userId,
    body,
  });
  return result.data;
}

// Delete an availability period (backend keeps referenced periods as inactive)
export async function deleteAvailability(userId, periodId) {
  const result = await apiRequest('/availability/' + periodId, {
    method: 'DELETE',
    userId,
  });
  return result.data;
}

// Check whether a specific quantity and inclusive date range can be booked
export async function checkAvailability(listingId, { quantity, startDate, endDate }) {
  const result = await apiRequest('/listings/' + listingId + '/availability/check', {
    query: { quantity, startDate, endDate },
  });
  return result.data;
}
