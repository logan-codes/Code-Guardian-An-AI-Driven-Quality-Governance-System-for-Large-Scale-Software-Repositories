import { useCallback, useEffect, useState } from 'react'

const KEY = 'cg-theme'

function initialTheme() {
  const saved = localStorage.getItem(KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/** Current colour theme ('dark' | 'light'), persisted in localStorage and applied to <html data-theme>. */
export function useTheme() {
  const [theme, setTheme] = useState(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(KEY, theme)
  }, [theme])

  const toggle = useCallback(() => setTheme(t => (t === 'dark' ? 'light' : 'dark')), [])
  return { theme, toggle }
}

/** Boolean state persisted in localStorage under `key`. */
export function usePersistentFlag(key, fallback = false) {
  const [value, setValue] = useState(() => {
    const v = localStorage.getItem(key)
    return v === null ? fallback : v === '1'
  })
  useEffect(() => { localStorage.setItem(key, value ? '1' : '0') }, [key, value])
  return [value, setValue]
}
