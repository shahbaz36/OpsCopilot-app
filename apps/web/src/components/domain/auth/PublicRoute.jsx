import { Navigate, Outlet } from 'react-router-dom'
import { useApp } from '../../../context/appContext.js'
import { AuthGateSkeleton } from './AuthLayout.jsx'

/**
 * Route guard redirecting authenticated users away from public auth routes.
 */
export function PublicRoute() {
  const { user, authReady, workspaces = [] } = useApp()

  if (!authReady) {
    return <AuthGateSkeleton />
  }

  if (user) {
    return <Navigate to={workspaces.length > 0 ? '/overview' : '/onboarding'} replace />
  }

  return <Outlet />
}
