import { usePolling } from '../../hooks/usePolling'
import { Link } from 'react-router-dom'
import { fetchAccumulationFor, fetchBrokers, fetchCompanyRecord, isOld, type Broker, type Headline } from '../../lib/events'
import { formatDate } from '../../lib/format'
import { formatCount } from '../../lib/marketFormat'
import { Panel, Stat } from './Panel'

const muted = 'text-zinc-600 dark:text-zinc-400'

function Checked({ on }: { on: string | undefined }) {
  if (!on) return null
  return (
    <p className={`mt-2 text-xs ${isOld(on) ? 'font-medium text-amber-800 dark:text-amber-300' : muted}`}>
      {isOld(on) ? 'May be out of date. ' : ''}Checked {formatDate(on)}. Source: ShareSansar.
    </p>
  )
}

function Headlines({ title, items, checked }: { title: string; items: Headline[]; checked?: string }) {
  return (
    <Panel title={title}>
      <ul className="space-y-2">
        {items.map((h) => (
          <li key={h.url} className="text-sm">
            <a href={h.url} target="_blank" rel="noreferrer" className="text-zinc-900 underline-offset-2 hover:underline dark:text-zinc-100">{h.title}</a>
            <span className={`ml-2 text-xs ${muted}`}>{formatDate(h.date)}</span>
          </li>
        ))}
      </ul>
      <Checked on={checked} />
    </Panel>
  )
}

function BrokerList({ title, rows }: { title: string; rows: Broker[] }) {
  return (
    <div>
      <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{title}</h3>
      <ul className="mt-1 space-y-1">
        {rows.map((b) => (
          <li key={b.broker} className="flex justify-between gap-3 text-sm">
            <span className={`min-w-0 truncate ${muted}`} title={b.name}>{b.broker}. {b.name}</span>
            <span className="whitespace-nowrap text-zinc-900 dark:text-zinc-100">{formatCount(b.quantity)} ({Math.round(b.share * 100)}%)</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Dividends, notices, news, ownership and brokers. Parts with nothing recorded are left out. */
export function CompanyNews({ symbol }: { symbol: string }) {
  const { data: record } = usePolling(() => fetchCompanyRecord(symbol), [symbol])
  const { data: brokers } = usePolling(() => fetchBrokers(symbol), [symbol])
  const { data: held } = usePolling(() => fetchAccumulationFor(symbol), [symbol])
  const profile = record?.profile
  const dividends = record?.dividends ?? []

  return (
    <>
      {profile && (
        <Panel title="Ownership and listing">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Listed shares" value={formatCount(profile.listed_shares)} />
            <Stat label="Public / promoter" value={profile.public_pct == null || profile.promoter_pct == null ? '—' : `${Math.round(profile.public_pct)}% / ${Math.round(profile.promoter_pct)}%`} />
            <Stat label="Face value" value={profile.face_value == null ? '—' : `Rs ${profile.face_value}`} />
            <Stat label="Listed on" value={profile.listing_date ? formatDate(profile.listing_date) : '—'} />
          </div>
          <p className={`mt-2 text-xs ${muted}`}>From NEPSE{record?.checked.profile && `, checked ${formatDate(record.checked.profile)}`}.</p>
        </Panel>
      )}

      {dividends.length > 0 && (
        <Panel title="Dividends and book closures">
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Dividend table, scrolls sideways">
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-xs ${muted}`}>
                  <th className="py-1 pr-4 font-medium">Fiscal year</th>
                  <th className="py-1 pr-4 font-medium">Cash</th>
                  <th className="py-1 pr-4 font-medium">Bonus</th>
                  <th className="py-1 font-medium">Book closed</th>
                </tr>
              </thead>
              <tbody className="text-zinc-900 dark:text-zinc-100">
                {dividends.slice(0, 8).map((d, i) => (
                  <tr key={i}>
                    <td className="py-1 pr-4">{d.fiscal_year}</td>
                    <td className="py-1 pr-4">{d.cash_pct == null ? '—' : `${d.cash_pct}%`}</td>
                    <td className="py-1 pr-4">{d.bonus_pct == null ? '—' : `${d.bonus_pct}%`}</td>
                    <td className="py-1">{d.book_close ? formatDate(d.book_close) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Checked on={record?.checked.dividends} />
        </Panel>
      )}

      {brokers && (
        <Panel title="Who traded it" caption={`Busiest brokers on ${formatDate(brokers.session_date)}, out of ${formatCount(brokers.quantity)} shares. A broker acts for many clients.`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <BrokerList title="Bought most" rows={brokers.buyers} />
            <BrokerList title="Sold most" rows={brokers.sellers} />
          </div>
          {held && held.sessions.length > 1 && (
            <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">
              Over the last {held.sessions.length} sessions collected, the three biggest net buyers kept{' '}
              <strong>{Math.round(held.bought_by_three * 100)}%</strong> of the shares traded
              {held.buyers[0] && `, led by broker ${held.buyers[0].broker}`}.{' '}
              <Link to="/brokers" className="font-bold underline underline-offset-2">Compare all shares</Link>
            </p>
          )}
        </Panel>
      )}

      {!!record?.announcements?.length && <Headlines title="Announcements" items={record.announcements} checked={record.checked.announcements} />}
      {!!record?.news?.length && <Headlines title="In the news" items={record.news} checked={record.checked.news} />}
    </>
  )
}
