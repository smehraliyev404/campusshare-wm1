import { useEffect, useState } from 'react'

const STORAGE_EVENT = 'cs:storage'

function readStoredValue(key, initialValue) {
  if (!key) return initialValue
  try {
    const saved = localStorage.getItem(key)
    return saved !== null ? JSON.parse(saved) : initialValue
  } catch {
    return initialValue
  }
}

// Persists JSON state in localStorage under `key`, re-reads when `key` changes,
// and keeps multiple mounted hooks on the same key in sync.
export function useLocalStorage(key, initialValue) {
  const [entry, setEntry] = useState(() => ({
    key,
    value: readStoredValue(key, initialValue),
  }))

  // Sync state once when `key` changes without remounting so we never expose
  // the previous key's value or re-parse localStorage on subsequent renders.
  let value = entry.value
  if (entry.key !== key) {
    value = readStoredValue(key, initialValue)
    setEntry({ key, value })
  }

  useEffect(() => {
    if (!key) return undefined

    function syncFromStorage(event) {
      const changedKey = event.type === STORAGE_EVENT ? event.detail.key : event.key
      if (changedKey === null || changedKey === key) {
        setEntry({ key, value: readStoredValue(key, initialValue) })
      }
    }

    window.addEventListener(STORAGE_EVENT, syncFromStorage)
    window.addEventListener('storage', syncFromStorage)
    return () => {
      window.removeEventListener(STORAGE_EVENT, syncFromStorage)
      window.removeEventListener('storage', syncFromStorage)
    }
  }, [key, initialValue])

  function setValue(nextValue) {
    const current = readStoredValue(key, initialValue)
    const resolved = typeof nextValue === 'function' ? nextValue(current) : nextValue

    if (key) {
      try {
        localStorage.setItem(key, JSON.stringify(resolved))
        window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: { key } }))
      } catch {
        // Ignore storage quota or private-mode errors
      }
    }

    setEntry({ key, value: resolved })
  }

  return [value, setValue]
}
