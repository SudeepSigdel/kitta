import {
  Bot, Briefcase, CalendarDays, Landmark, Users, BookOpen, Coins, Lock, CandlestickChart, Calculator, GitCompareArrows, Home, LineChart, PieChart, ShieldCheck, SlidersHorizontal,
  Sparkles, Star, Wallet,
} from 'lucide-react'
import type { ComponentType } from 'react'

export interface NavItem {
  to: string
  label: string
  icon: ComponentType<{ className?: string }>
  end?: boolean
  /** Shorter label for the mobile bottom bar. */
  short?: string
}

/** Everyday destinations: in the top bar on desktop. */
export const PRIMARY: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/markets', label: 'Market', icon: LineChart },
  { to: '/chart/NEPSE', label: 'Charts', icon: CandlestickChart },
  { to: '/my-shares', label: 'My shares', short: 'Mine', icon: PieChart },
  { to: '/screener', label: 'Screener', icon: SlidersHorizontal },
]

export const MORE: NavItem[] = [
  { to: '/calendar', label: 'Calendar and IPOs', icon: CalendarDays },
  { to: '/dividends', label: 'Dividends', icon: Coins },
  { to: '/brokers', label: 'Brokers', icon: Users },
  { to: '/funds', label: 'Mutual funds', icon: Landmark },
  { to: '/watchlist', label: 'Watchlist', icon: Star },
  { to: '/compare', label: 'Compare', icon: GitCompareArrows },
  { to: '/tools', label: 'Calculators', icon: Calculator },
  { to: '/paper', label: 'Paper trading', icon: Wallet },
  { to: '/portfolio', label: 'Exit tracker', icon: Briefcase },
  { to: '/agents', label: 'Trading bots', icon: Bot },
  { to: '/signals', label: 'Model experiment', icon: Sparkles },
  { to: '/trust', label: 'How good is the model?', icon: ShieldCheck },
  { to: '/learn', label: 'Learn the basics', icon: BookOpen },
  { to: '/privacy', label: 'Privacy', icon: Lock },
]
