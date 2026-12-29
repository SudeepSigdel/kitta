import { usePolling } from '../../hooks/usePolling'
import { formatDate, formatPrice } from '../../lib/format'
import { fetchRange } from '../../lib/marketApi'
import { rangeIsCurrent } from '../../lib/priceRange'
import { Panel } from './Panel'

/** How widely the price tends to move. Shown only while it is based on recent prices. */
export function TypicalRange({ symbol, session }: { symbol: string; session: string | null | undefined }) {
  // Not every security has one, and an old server has none: the panel then stays away.
  const { data } = usePolling(() => fetchRange(symbol).catch(() => null), [symbol])
  if (!data || data.symbol !== symbol || !rangeIsCurrent(data.as_of, session)) return null

  return (
    <Panel title="Typical range, next 10 trading days">
      <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
        Rs {formatPrice(data.low)} to Rs {formatPrice(data.high)}
      </p>
      <p className="mt-1 max-w-prose text-sm text-zinc-600 dark:text-zinc-400">
        How much {symbol} usually moves, starting from Rs {formatPrice(data.close)} on {formatDate(data.as_of)}. In past
        tests the price ended inside such a range at least about 8 times in 10, and the rest of the time outside it.
        It says nothing about which way the price will go, and it is not a target.
      </p>
    </Panel>
  )
}
