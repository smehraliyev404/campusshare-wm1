import { apiRequest } from './client.js';

// All availability periods for one listing (not paginated)
export async function getAvailability(listingId) {
  const result = await apiRequest('/listings/' + listingId + '/availability');
  return result.data;
}
