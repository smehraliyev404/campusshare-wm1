import { useEffect, useState } from 'react';

// Runs asyncFn when the component mounts and every time a value in deps changes.
// Returns { data, loading, error, reload }.
export function useAsync(asyncFn, deps) {
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: null });

  // one text key for "this exact request", e.g. '["usr-001"]#0'
  const key = JSON.stringify(deps) + '#' + reloadCount;

  useEffect(() => {
    // if the key changes before the answer arrives, the old answer is ignored,
    // so a slow response for the previous user can't overwrite the new one
    let ignore = false;

    asyncFn()
      .then((data) => {
        if (!ignore) setResult({ key, data, error: null });
      })
      .catch((error) => {
        if (!ignore) setResult({ key, data: null, error });
      });

    return () => {
      ignore = true;
    };
    // asyncFn is a new function on every render; key already says when to run again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // derived during render: still loading until the answer for the current key is stored
  const loading = result.key !== key;

  function reload() {
    setReloadCount((count) => count + 1);
  }

  return {
    data: result.data,
    loading,
    error: loading ? null : result.error,
    reload,
  };
}
