import { useCallback, useEffect, useRef, useState } from 'react'

export type AsyncState = 'idle' | 'loading' | 'error' | 'ready'

export interface AsyncResult<T> {
  data: T | undefined
  state: AsyncState
  error: Error | undefined
  /** Re-run the loader. Used by every "Retry" button. */
  reload: () => void
  /** Replace the data locally after a mutation, without a round trip. */
  setData: (next: T) => void
  /** True only for the first load, so refreshes do not flash a skeleton. */
  isFirstLoad: boolean
}

/**
 * The single data-loading primitive. Every page uses it so that loading,
 * error and retry behave identically across the app.
 *
 * `deps` works like a `useEffect` dependency list: change it and the loader
 * re-runs. Results from a superseded run are discarded.
 */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = []): AsyncResult<T> {
  const [data, setData] = useState<T | undefined>(undefined)
  const [state, setState] = useState<AsyncState>('loading')
  const [error, setError] = useState<Error | undefined>(undefined)
  const [nonce, setNonce] = useState(0)
  const hasLoaded = useRef(false)

  /* Kept in a ref so an inline arrow loader does not restart the effect. */
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    let active = true
    setState('loading')
    setError(undefined)

    loaderRef
      .current()
      .then((result) => {
        if (!active) return
        setData(result)
        setState('ready')
        hasLoaded.current = true
      })
      .catch((cause: unknown) => {
        if (!active) return
        setError(cause instanceof Error ? cause : new Error('Something went wrong.'))
        setState('error')
      })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce, ...deps])

  const reload = useCallback(() => {
    setNonce((value) => value + 1)
  }, [])

  return {
    data,
    state,
    error,
    reload,
    setData,
    isFirstLoad: state === 'loading' && !hasLoaded.current,
  }
}
