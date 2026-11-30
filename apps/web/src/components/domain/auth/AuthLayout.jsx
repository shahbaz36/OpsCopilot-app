import { Outlet } from 'react-router-dom'
import { Skeleton } from '../../ui/Skeleton.jsx'

/**
 * Centered bootstrap skeleton displayed while initial session state resolves.
 */
export function AuthGateSkeleton() {
  return (
    <div className="h-screen w-full bg-canvas flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-surface border border-subtle rounded-lg p-6 space-y-3">
        <Skeleton className="w-32" />
        <Skeleton variant="block" className="h-16" />
        <Skeleton className="w-48" />
      </div>
    </div>
  )
}

/**
 * Full-bleed canvas layout wrapper for public auth and onboarding routes.
 */
export function AuthLayout() {
  return (
    <div className="min-h-screen w-full bg-canvas">
      <Outlet />
    </div>
  )
}
