import { Outlet } from 'react-router-dom'
import { CommandPalette } from './CommandPalette.jsx'
import { Sidebar } from './Sidebar.jsx'
import { TopBar } from './TopBar.jsx'

/**
 * Authenticated workspace layout shell with sidebar, top bar, routed main outlet, and command palette.
 */
export function AppShell() {
  return (
    <div className="h-screen w-full overflow-hidden flex bg-canvas text-primary">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 min-h-0 overflow-y-auto p-5 md:p-6">
          <Outlet />
        </main>
      </div>
      <CommandPalette />
    </div>
  )
}
