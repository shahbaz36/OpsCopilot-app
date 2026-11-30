import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthLayout } from './components/domain/auth/AuthLayout.jsx'
import { ProtectedRoute } from './components/domain/auth/ProtectedRoute.jsx'
import { PublicRoute } from './components/domain/auth/PublicRoute.jsx'
import { AppShell } from './components/domain/layout/AppShell.jsx'
import { Skeleton } from './components/ui/Skeleton.jsx'
import { AppProvider } from './context/AppProvider.jsx'
import { ThemeProvider } from './theme/ThemeProvider.jsx'

function lazyView(loader, exportName) {
  return lazy(() => loader().then((module) => ({ default: module[exportName] })))
}

const AuthView = lazyView(() => import('./views/AuthView.jsx'), 'AuthView')
const OverviewView = lazyView(() => import('./views/OverviewView.jsx'), 'OverviewView')
const TicketsView = lazyView(() => import('./views/TicketsView.jsx'), 'TicketsView')
const TicketDetailView = lazyView(
  () => import('./views/TicketDetailView.jsx'),
  'TicketDetailView',
)
const KnowledgeView = lazyView(() => import('./views/KnowledgeView.jsx'), 'KnowledgeView')
const TeamView = lazyView(() => import('./views/TeamView.jsx'), 'TeamView')
const SettingsView = lazyView(() => import('./views/SettingsView.jsx'), 'SettingsView')

function AuthRouteFallback() {
  return (
    <div className="min-h-screen w-full bg-canvas flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-surface border border-subtle rounded-lg p-6 space-y-3">
        <Skeleton className="w-32" />
        <Skeleton variant="block" className="h-16" />
        <Skeleton className="w-48" />
      </div>
    </div>
  )
}

function WorkspaceRouteFallback() {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="bg-surface border border-subtle rounded-lg p-4 space-y-3">
        <Skeleton variant="block" className="h-24" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  )
}

function renderWorkspaceView(element) {
  return <Suspense fallback={<WorkspaceRouteFallback />}>{element}</Suspense>
}

function AppRoutes() {
  return (
    <Suspense fallback={<AuthRouteFallback />}>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route element={<AuthLayout />}>
            <Route path="/signin" element={<AuthView mode="signin" />} />
            <Route path="/signup" element={<AuthView mode="signup" />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute requireWorkspace={false} />}>
          <Route element={<AuthLayout />}>
            <Route path="/onboarding" element={<AuthView mode="onboarding" />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/overview" replace />} />
            <Route path="/overview" element={renderWorkspaceView(<OverviewView />)} />
            <Route path="/tickets" element={renderWorkspaceView(<TicketsView />)} />
            <Route
              path="/tickets/:ticketId"
              element={renderWorkspaceView(<TicketDetailView />)}
            />
            <Route path="/knowledge" element={renderWorkspaceView(<KnowledgeView />)} />
            <Route path="/team" element={renderWorkspaceView(<TeamView />)} />
            <Route path="/settings" element={renderWorkspaceView(<SettingsView />)} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/overview" replace />} />
      </Routes>
    </Suspense>
  )
}

export function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </ThemeProvider>
  )
}

export default App
