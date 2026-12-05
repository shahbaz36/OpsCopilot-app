import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { THEME_STORAGE_KEY, ThemeContext } from './themeContext'

const THEME_TRANSITION_CLASS = 'theme-transitioning'
const THEME_TRANSITION_CLEANUP_MS = 180

function readInitialTheme() {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark'
  }
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return stored === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/**
 * Provides light/dark theme state synchronized with document.documentElement and localStorage,
 * using GPU-composited View Transitions (with lightweight CSS fallback) for lag-free switching.
 */
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readInitialTheme)
  const themeRef = useRef(theme)
  const transitionTimerRef = useRef(null)

  const triggerFallbackTransition = useCallback(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current)
    }
    root.classList.add(THEME_TRANSITION_CLASS)
    transitionTimerRef.current = window.setTimeout(() => {
      root.classList.remove(THEME_TRANSITION_CLASS)
      transitionTimerRef.current = null
    }, THEME_TRANSITION_CLEANUP_MS)
  }, [])

  const applyThemeWithTransition = useCallback(
    (nextTheme) => {
      themeRef.current = nextTheme
      if (typeof document === 'undefined') {
        setThemeState(nextTheme)
        return
      }

      const root = document.documentElement
      const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches

      if (!prefersReduced && typeof document.startViewTransition === 'function') {
        try {
          document.startViewTransition(() => {
            root.classList.toggle('dark', nextTheme === 'dark')
            flushSync(() => {
              setThemeState(nextTheme)
            })
          })
          return
        } catch {
          // Fall back to lightweight CSS transition if View Transition fails.
        }
      }

      if (!prefersReduced) {
        triggerFallbackTransition()
      }
      setThemeState(nextTheme)
    },
    [triggerFallbackTransition],
  )

  useEffect(() => {
    themeRef.current = theme
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage failures in restricted browsing contexts.
    }
  }, [theme])

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current)
        transitionTimerRef.current = null
      }
      if (typeof document !== 'undefined') {
        document.documentElement.classList.remove(THEME_TRANSITION_CLASS)
      }
    }
  }, [])

  const setTheme = useCallback(
    (nextTheme) => {
      const resolved = nextTheme === 'dark' ? 'dark' : 'light'
      if (resolved === themeRef.current) return
      applyThemeWithTransition(resolved)
    },
    [applyThemeWithTransition],
  )

  const toggleTheme = useCallback(() => {
    const nextTheme = themeRef.current === 'dark' ? 'light' : 'dark'
    applyThemeWithTransition(nextTheme)
  }, [applyThemeWithTransition])

  const value = useMemo(
    () => ({ theme, toggleTheme, setTheme }),
    [theme, toggleTheme, setTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
