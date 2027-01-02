import { useEffect, useState } from 'react'

// Fetches every page of a paginated API endpoint (page 1..N while hasNextPage is true).
// Returns { data, loading, error, reload }, matching useAsync.
export function useAllPages(fetchPage, deps) {
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState({
    key: null,
    depsKey: null,
    data: null,
    error: null,
  })

  const depsKey = JSON.stringify(deps)
  const key = depsKey + '#' + reloadCount

  useEffect(() => {
    let ignore = false

    async function loadAllPages() {
      const items = []
      let page = 1
      let hasNextPage = true

      while (hasNextPage) {
        const response = await fetchPage(page)
        if (ignore) return

        const pageItems = Array.isArray(response?.data) ? response.data : []
        items.push(...pageItems)
        hasNextPage = Boolean(response?.pagination?.hasNextPage)
        page = page + 1
      }

      if (!ignore) {
        setResult({ key, depsKey, data: items, error: null })
      }
    }

    loadAllPages().catch((error) => {
      if (!ignore) {
        setResult({ key, depsKey, data: null, error })
      }
    })

    return () => {
      ignore = true
    }
    // fetchPage is recreated on each render; key already tracks deps and reloadCount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const loading = result.key !== key
  const data = result.depsKey === depsKey ? result.data : null

  function reload() {
    setReloadCount((count) => count + 1)
  }

  return {
    data,
    loading,
    error: loading ? null : result.error,
    reload,
  }
}
