import { useCurrentUser } from './useCurrentUser.js'
import { useLocalStorage } from './useLocalStorage.js'

const EMPTY_IDS = []

function normalizeIds(value) {
  if (!Array.isArray(value)) return EMPTY_IDS
  const unique = []
  for (const item of value) {
    if (typeof item === 'string' && item !== '' && !unique.includes(item)) {
      unique.push(item)
    }
  }
  return unique
}

// Per-user favourites stored in localStorage under cs:favourites:<userId>
export function useFavourites() {
  const { currentUserId } = useCurrentUser()
  const storageKey = currentUserId ? 'cs:favourites:' + currentUserId : null
  const [storedIds, setStoredIds] = useLocalStorage(storageKey, EMPTY_IDS)

  const favouriteIds = normalizeIds(storedIds)

  function isFavourite(listingId) {
    return favouriteIds.includes(listingId)
  }

  function toggleFavourite(listingId) {
    if (!storageKey || !listingId) return
    setStoredIds((prev) => {
      const current = normalizeIds(prev)
      if (current.includes(listingId)) {
        return current.filter((id) => id !== listingId)
      }
      return [...current, listingId]
    })
  }

  function removeFavourite(listingId) {
    if (!storageKey || !listingId) return
    setStoredIds((prev) => normalizeIds(prev).filter((id) => id !== listingId))
  }

  return {
    favouriteIds,
    isFavourite,
    toggleFavourite,
    removeFavourite,
  }
}
