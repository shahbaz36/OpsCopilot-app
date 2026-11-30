import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useApp } from '../../../context/appContext.js'
import { AuthGateSkeleton } from './AuthLayout.jsx'

/**
 * Route guard ensuring an authenticated user (and optionally at least one workspace) before rendering children.
 */
export function ProtectedRoute({ requireWorkspace = true }) {
  const { user, authReady, workspaces = [] } = useApp()
  const location = useLocation()

  if (!authReady) {
    return <AuthGateSkeleton />
  }

  if (!user) {
    return <Navigate to="/signin" replace state={{ from: location }} />
  }

  if (requireWorkspace && workspaces.length === 0) {
    return <Navigate to="/onboarding" replace />
  }

  return <Outlet />
}
