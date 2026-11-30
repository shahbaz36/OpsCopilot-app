import { createContext, useContext } from 'react'

export const AppContext = createContext(null)

/**
 * Access global OpsCopilot application state, routing, triage session metadata, and API actions.
 */
export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider')
  }
  return ctx
}
