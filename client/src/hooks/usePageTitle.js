import { useEffect } from 'react'

// Sets the browser tab title, e.g. "Nikola Jokić · NBA Analytics".
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · NBA Analytics` : 'NBA Analytics'
  }, [title])
}
