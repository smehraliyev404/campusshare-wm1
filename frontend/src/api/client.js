// Every request to the backend goes through apiRequest().
// List endpoints return { data, pagination }, single items return { data }.

const BASE_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001') + '/api';

export async function apiRequest(path, options = {}) {
  const { method = 'GET', query, body, userId } = options;

  let url = BASE_URL + path;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      // empty filters are left out so the backend uses its defaults
      if (value !== '' && value !== null && value !== undefined) {
        params.append(key, value);
      }
    }
    const queryString = params.toString();
    if (queryString) url += '?' + queryString;
  }

  const headers = {};
  if (userId) headers['X-User-Id'] = userId;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only throws when the server can't be reached at all
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null; // empty body
  }

  if (!response.ok) {
    const problem = json && json.error ? json.error : {};
    const error = new Error(problem.message || 'Request failed (' + response.status + ')');
    error.status = response.status;
    error.code = problem.code;
    error.details = problem.details;
    throw error;
  }

  return json;
}
