import {
  Bot, Briefcase, CandlestickChart, Calculator, GitCompareArrows, Home, LineChart, PieChart, ShieldCheck, SlidersHorizontal,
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
  { to: '/signals', label: 'Signals', icon: Sparkles },
]

export const MORE: NavItem[] = [
  { to: '/watchlist', label: 'Watchlist', icon: Star },
  { to: '/compare', label: 'Compare', icon: GitCompareArrows },
  { to: '/tools', label: 'Calculators', icon: Calculator },
  { to: '/paper', label: 'Paper trading', icon: Wallet },
  { to: '/portfolio', label: 'Exit tracker', icon: Briefcase },
  { to: '/agents', label: 'Trading bots', icon: Bot },
  { to: '/trust', label: 'How good are the signals?', icon: ShieldCheck },
]
