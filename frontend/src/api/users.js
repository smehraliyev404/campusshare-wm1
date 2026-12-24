import { apiRequest } from './client.js';

// One page of users: { data, pagination }
export function getUsers(page = 1, limit = 100) {
  return apiRequest('/users', { query: { page, limit } });
}

// All users, page after page until there is no next page
export async function getAllUsers() {
  const users = [];
  let page = 1;
  let hasNextPage = true;
  while (hasNextPage) {
    const result = await getUsers(page);
    users.push(...result.data);
    hasNextPage = result.pagination.hasNextPage;
    page = page + 1;
  }
  return users;
}

// The selected user, including private fields like email
export async function getCurrentUser(userId) {
  const result = await apiRequest('/users/me', { userId });
  return result.data;
}

// Public profile of any user
export async function getUser(id) {
  const result = await apiRequest('/users/' + id);
  return result.data;
}

// Save the selected user's own profile. Only the fields in body change.
export async function updateProfile(userId, body) {
  const result = await apiRequest('/users/me', { method: 'PATCH', userId, body });
  return result.data;
}
