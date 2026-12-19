import { apiRequest } from './client.js';

// All categories (not paginated)
export async function getCategories() {
  const result = await apiRequest('/categories');
  return result.data;
}
