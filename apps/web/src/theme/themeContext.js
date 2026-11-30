import { createContext, useContext } from 'react'

export const THEME_STORAGE_KEY = 'opscopilot-theme'

export const ThemeContext = createContext(null)

/**
 * Access the active theme state and controls from ThemeProvider.
 * @returns {{ theme: 'light' | 'dark', toggleTheme: () => void, setTheme: (next: 'light' | 'dark') => void }}
 */
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return ctx
}
