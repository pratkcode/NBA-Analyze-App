import { useCallback, useEffect, useRef, useState } from 'react'

// Loads data with `fetcher()` whenever `deps` change.
// Returns { data, loading, error, reload }. Pass enabled=false to skip loading.
// Optional pollDelay(data) returns the milliseconds until the next background refresh, or null
// to stop. Background refreshes keep the current data on screen, even if they fail.
export function useApi(fetcher, deps = [], { enabled = true, pollDelay } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null })
  const [nonce, setNonce] = useState(0)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const pollDelayRef = useRef(pollDelay)
  pollDelayRef.current = pollDelay

  useEffect(() => {
    if (!enabled) { setState({ data: null, loading: false, error: null }); return }
    let cancelled = false
    let timer = null

    const scheduleRefresh = current => {
      const delay = pollDelayRef.current?.(current)
      if (delay) timer = setTimeout(() => refresh(current), delay)
    }
    const refresh = current => {
      // Don't make requests from a background tab; check again later.
      if (document.hidden) { scheduleRefresh(current); return }
      fetcherRef.current()
        .then(data => {
          if (cancelled) return
          if (data?.stale && !current?.stale) window.dispatchEvent(new Event('nba-data-stale'))
          setState({ data, loading: false, error: null })
          scheduleRefresh(data)
        })
        .catch(() => { if (!cancelled) scheduleRefresh(current) })
    }

    setState({ data: null, loading: true, error: null })
    fetcherRef.current()
      .then(data => {
        // The server marks data as stale when NBA.com was unreachable and a saved copy was used.
        if (data?.stale) window.dispatchEvent(new Event('nba-data-stale'))
        if (cancelled) return
        setState({ data, loading: false, error: null })
        scheduleRefresh(data)
      })
      .catch(error => { if (!cancelled) setState({ data: null, loading: false, error }) })
    return () => { cancelled = true; clearTimeout(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, nonce])

  const reload = useCallback(() => setNonce(n => n + 1), [])
  return { ...state, reload }
}
