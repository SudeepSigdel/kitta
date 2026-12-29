import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { sendEach } from '../lib/session'
import {
  addWatchlistSymbol,
  createHolding,
  deleteHolding,
  fetchHoldings,
  fetchWatchlist,
  removeWatchlistSymbol,
} from '../lib/api'
import type { Holding, HoldingRecord } from '../types'

const LOCAL_WATCHLIST_KEY = 'nsd_watchlist_v1'
const LOCAL_POSITIONS_KEY = 'nsd_positions_v1'

function readLocalWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_WATCHLIST_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function readLocalHoldings(): Holding[] {
  try {
    const raw = localStorage.getItem(LOCAL_POSITIONS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function storeLocalWatchlist(symbols: string[]): boolean {
  try {
    localStorage.setItem(LOCAL_WATCHLIST_KEY, JSON.stringify(symbols))
    return true
  } catch {
    return false
  }
}

/** Forgets what reached the account and keeps the rest for next time. */
function keepUnsent(symbols: string[], holdings: Holding[]) {
  try {
    if (symbols.length) localStorage.setItem(LOCAL_WATCHLIST_KEY, JSON.stringify(symbols))
    else localStorage.removeItem(LOCAL_WATCHLIST_KEY)
    if (holdings.length) localStorage.setItem(LOCAL_POSITIONS_KEY, JSON.stringify(holdings))
    else localStorage.removeItem(LOCAL_POSITIONS_KEY)
  } catch {
    // Storage can fail in private/restricted browser contexts.
  }
}

function toHolding(record: HoldingRecord): Holding {
  return {
    id: String(record.id),
    symbol: record.symbol,
    entryDate: record.entry_date,
    entryPrice: record.entry_price,
    quantity: record.quantity,
    createdAt: new Date(record.created_at).getTime(),
  }
}

interface UserDataContextValue {
  symbols: string[]
  isWatched: (symbol: string) => boolean
  toggleWatch: (symbol: string) => void
  removeWatch: (symbol: string) => void
  holdings: Holding[]
  addHolding: (input: Omit<Holding, 'id' | 'createdAt'>) => void
  removeHolding: (id: string) => void
  loading: boolean
  /** The lists could not be read; what is shown is not the account's. */
  loadError: boolean
  /** The last change was not saved. */
  saveError: string | null
  reload: () => void
}

const UserDataContext = createContext<UserDataContextValue | null>(null)

/**
 * Server-persisted watchlist/holdings for the logged-in user, shared across
 * the whole app (dashboard star buttons, watchlist page, portfolio page) so
 * they don't each hit the API independently. On the first load after login,
 * any pre-existing browser-local data (from before accounts existed) is
 * imported into the account once, then cleared.
 */
export function UserDataProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  const [symbols, setSymbols] = useState<string[]>([])
  const [holdings, setHoldings] = useState<Holding[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const migratedRef = useRef(false)

  useEffect(() => {
    if (!isAuthenticated) {
      // Without an account the watchlist lives in this browser, and moves to the account at sign-in.
      setSymbols(readLocalWatchlist())
      setHoldings([])
      migratedRef.current = false
      setLoadError(false)
      setSaveError(null)
      return
    }

    let cancelled = false
    setLoading(true)
    setLoadError(false)

    async function loadAndMigrate() {
      if (!migratedRef.current) {
        migratedRef.current = true
        const localSymbols = readLocalWatchlist()
        const localHoldings = readLocalHoldings()

        const unsentSymbols = await sendEach(localSymbols, addWatchlistSymbol)
        const unsentHoldings = await sendEach(localHoldings, (h) =>
          createHolding({
            symbol: h.symbol,
            entry_date: h.entryDate,
            entry_price: h.entryPrice,
            quantity: h.quantity,
          })
        )
        if (localSymbols.length || localHoldings.length) {
          keepUnsent(unsentSymbols, unsentHoldings)
        }
      }

      const [watchlistRes, holdingsRes] = await Promise.all([fetchWatchlist(), fetchHoldings()])
      if (cancelled) return
      setSymbols(watchlistRes.map((w) => w.symbol))
      setHoldings(holdingsRes.map(toHolding))
      setLoading(false)
    }

    loadAndMigrate().catch(() => {
      if (cancelled) return
      setLoadError(true)
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, attempt])

  const isWatched = useCallback((symbol: string) => symbols.includes(symbol.toUpperCase()), [symbols])

  const toggleWatch = useCallback(
    (symbol: string) => {
      const sym = symbol.toUpperCase()
      const has = isWatched(sym)
      const next = has ? symbols.filter((s) => s !== sym) : [...symbols, sym]
      setSymbols(next)
      if (!isAuthenticated) {
        setSaveError(storeLocalWatchlist(next) ? null : 'This browser would not save your watchlist.')
        return
      }
      const request = has ? removeWatchlistSymbol(sym) : addWatchlistSymbol(sym)
      setSaveError(null)
      request.catch(() => {
        setSymbols((current) => (has ? [...current, sym] : current.filter((s) => s !== sym)))
        setSaveError(`${sym} could not be ${has ? 'removed from' : 'added to'} your watchlist. Try again.`)
      })
    },
    [isWatched, isAuthenticated, symbols]
  )

  const removeWatch = useCallback((symbol: string) => {
    const sym = symbol.toUpperCase()
    setSymbols((current) => current.filter((s) => s !== sym))
    setSaveError(null)
    if (!isAuthenticated) {
      storeLocalWatchlist(readLocalWatchlist().filter((s) => s !== sym))
      return
    }
    removeWatchlistSymbol(sym).catch(() => {
      setSymbols((current) => [...current, sym])
      setSaveError(`${sym} could not be removed from your watchlist. Try again.`)
    })
  }, [isAuthenticated])

  const addHolding = useCallback((input: Omit<Holding, 'id' | 'createdAt'>) => {
    createHolding({
      symbol: input.symbol,
      entry_date: input.entryDate,
      entry_price: input.entryPrice,
      quantity: input.quantity,
    })
      .then((record) => {
        setSaveError(null)
        setHoldings((current) => [...current, toHolding(record)])
      })
      .catch(() => setSaveError(`${input.symbol} could not be saved. Try again.`))
  }, [])

  const removeHolding = useCallback((id: string) => {
    setSaveError(null)
    deleteHolding(Number(id))
      .then(() => setHoldings((current) => current.filter((h) => h.id !== id)))
      .catch(() => setSaveError('That holding could not be removed. Try again.'))
  }, [])

  const value: UserDataContextValue = {
    symbols,
    isWatched,
    toggleWatch,
    removeWatch,
    holdings,
    addHolding,
    removeHolding,
    loading,
    loadError,
    saveError,
    reload,
  }

  return <UserDataContext.Provider value={value}>{children}</UserDataContext.Provider>
}

export function useUserData() {
  const ctx = useContext(UserDataContext)
  if (!ctx) throw new Error('useUserData must be used within UserDataProvider')
  return ctx
}
