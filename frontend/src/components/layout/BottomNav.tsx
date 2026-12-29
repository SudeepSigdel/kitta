import { Menu } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useLang } from '../../lib/i18n'
import { MoreMenu } from './MoreMenu'
import { MORE, PRIMARY, type NavItem } from './navItems'

// The screener moves into the sheet on phones; four tabs plus "More" fit comfortably.
const IN_SHEET = new Set(['/screener'])
const TABS = PRIMARY.filter((item) => !IN_SHEET.has(item.to))
const SHEET: NavItem[] = [...PRIMARY.filter((item) => IN_SHEET.has(item.to)), ...MORE]

const tabClass = (active: boolean) =>
  `flex flex-1 flex-col items-center gap-0.5 py-1.5 text-xs font-semibold ${
    active ? 'text-blue-700 dark:text-blue-400' : 'text-zinc-500 dark:text-zinc-400'
  }`

export function BottomNav() {
  const { t } = useLang()
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-zinc-800 dark:bg-zinc-950 md:hidden">
      {TABS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => tabClass(isActive)}>
          <item.icon className="h-5 w-5" />
          {t(item.short ?? item.label)}
        </NavLink>
      ))}
      <MoreMenu
        items={SHEET}
        className="flex flex-1"
        panelClass="fixed inset-x-3 bottom-16 max-h-[70vh] overflow-y-auto"
        trigger={(active) => (
          <span className={tabClass(active)}>
            <Menu className="h-5 w-5" />
            {t('More')}
          </span>
        )}
      />
    </nav>
  )
}
