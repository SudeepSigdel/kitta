import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { TopBar } from './TopBar'

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-zinc-950">
      <TopBar />
      <main className="min-w-0 flex-1 pb-20 md:pb-6">
        <Outlet />
      </main>
      <footer className="hidden border-t border-zinc-200 px-6 py-4 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 md:block">
        Research support, not financial advice. Prices can be delayed; check with your broker before trading.
      </footer>
      <BottomNav />
    </div>
  )
}
