import { ChevronDown, Moon, Sun } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { APP_TITLE } from '../../config'
import { useQuotes } from '../../hooks/useQuotes'
import { setLang, useLang } from '../../lib/i18n'
import { useTheme } from '../../hooks/useTheme'
import { Logo } from '../brand/Logo'
import { SearchInput } from '../ui/SearchInput'
import { MoreMenu } from './MoreMenu'
import { MORE, PRIMARY } from './navItems'

export function TopBar() {
  const { isDark, toggleTheme } = useTheme()
  const { lang, t } = useLang()
  const open = useQuotes()?.market_open

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-100 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2" aria-label={`${APP_TITLE}, home`}>
          <Logo className="h-7 w-7" />
          <span className="hidden text-2xl font-extrabold lowercase tracking-tighter text-zinc-900 dark:text-white sm:inline">{APP_TITLE}</span>
        </Link>
        {open && (
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Open
          </span>
        )}

        <nav className="ml-2 hidden h-full items-stretch gap-1 md:flex">
          {PRIMARY.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center whitespace-nowrap px-2.5 text-sm font-bold ${
                  isActive
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`
              }
            >
              {t(item.label)}
            </NavLink>
          ))}
          <MoreMenu
            items={MORE}
            className="relative flex items-center"
            panelClass="absolute right-0 top-full mt-1 w-64"
            trigger={(active) => (
              <span className={`flex items-center gap-1 px-2.5 text-sm font-semibold ${active ? 'text-blue-700 dark:text-blue-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                {t('More')} <ChevronDown className="h-3.5 w-3.5" />
              </span>
            )}
          />
        </nav>

        <div className="ml-auto flex min-w-0 flex-1 justify-end">
          <SearchInput />
        </div>
        <button
          type="button"
          onClick={() => setLang(lang === 'ne' ? 'en' : 'ne')}
          aria-label={lang === 'ne' ? 'EN, use English' : 'ने, नेपालीमा हेर्नुहोस्'}
          lang={lang === 'ne' ? 'en' : 'ne'}
          className="shrink-0 rounded-md px-1.5 py-1.5 text-sm font-bold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          {lang === 'ne' ? 'EN' : 'ने'}
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Use light theme' : 'Use dark theme'}
          className="shrink-0 rounded-md p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  )
}
