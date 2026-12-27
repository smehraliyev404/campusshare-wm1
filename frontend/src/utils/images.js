// Seeded images come from the backend as "/images/..." paths, so they need the backend's address in front.
// Full http(s) links (e.g. an avatar a user typed in) are used as they are.
const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001'

export function resolveImageUrl(path) {
  if (!path) return null
  if (path.startsWith('/')) return API_ORIGIN + path
  return path
}
