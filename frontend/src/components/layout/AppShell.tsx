import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { pageMeta } from '../../lib/pageMeta'
import { AlertWatcher } from '../market/AlertWatcher'
import { StalePrices } from '../market/StalePrices'
import { BottomNav } from './BottomNav'
import { TopBar } from './TopBar'

/** Keeps the tab title and search description in step with the page. */
function usePageMeta() {
  const { pathname } = useLocation()
  useEffect(() => {
    const { title, description } = pageMeta(pathname)
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    const link = document.querySelector('link[rel="canonical"]') ?? document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'canonical' }))
    link.setAttribute('href', `https://kitta.sudeepsigdel.com.np${pathname}`)
  }, [pathname])
}

export function AppShell() {
  usePageMeta()
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-zinc-950">
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-bold text-white focus:not-sr-only focus:absolute focus:left-2 focus:top-2"
      >
        Skip to content
      </a>
      <TopBar />
      <StalePrices />
      <AlertWatcher />
      <main id="content" tabIndex={-1} className="min-w-0 flex-1 pb-20 md:pb-6">
        <Outlet />
      </main>
      <footer className="hidden border-t border-zinc-200 px-6 py-4 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 md:block">
        Research support, not financial advice. Prices can be delayed; check with your broker before trading.
      </footer>
      <BottomNav />
    </div>
  )
}
