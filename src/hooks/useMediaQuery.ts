import { useEffect, useState } from 'react'

/** Subscribe to a media query. Used to switch tables to cards on mobile. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia(query).matches
  })

  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = (event: MediaQueryListEvent) => {
      setMatches(event.matches)
    }
    setMatches(list.matches)
    list.addEventListener('change', onChange)
    return () => {
      list.removeEventListener('change', onChange)
    }
  }, [query])

  return matches
}

/** Below the `md` breakpoint, where rows become cards. */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 767px)')
}
