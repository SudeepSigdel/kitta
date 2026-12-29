import { useLang } from '../../lib/i18n'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, matchPath, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import type { NavItem } from './navItems'

const itemClass = (active: boolean) =>
  `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
    active
      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200'
      : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800'
  }`

/** A button that opens the less frequent destinations and the account actions. */
export function MoreMenu({ items, className, panelClass, trigger }: {
  items: NavItem[]
  className: string
  panelClass: string
  trigger: (active: boolean) => ReactNode
}) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const { user, logout } = useAuth()
  const active = open || items.some((item) => matchPath({ path: item.to, end: false }, pathname))

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    const outside = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={ref} className={className}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="w-full">
        {trigger(active)}
      </button>
      {open && (
        <div className={`z-30 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 ${panelClass}`}>
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => itemClass(isActive)}>
              <item.icon className="h-4 w-4" />
              {t(item.label)}
            </NavLink>
          ))}
          <div className="mt-1 border-t border-zinc-100 pt-1 dark:border-zinc-800">
            {user ? (
              <button type="button" onClick={logout} className={`w-full ${itemClass(false)}`}>Log out</button>
            ) : (
              <NavLink to="/login" className={itemClass(false)}>Log in</NavLink>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
