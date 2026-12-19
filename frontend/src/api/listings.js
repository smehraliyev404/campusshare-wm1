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
