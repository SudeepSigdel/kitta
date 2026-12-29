import { Link } from 'react-router-dom'
import { GLOSSARY } from '../lib/glossary'

const h2 = 'text-xl font-bold text-zinc-900 dark:text-white'
const body = 'mt-2 max-w-prose text-sm leading-6 text-zinc-700 dark:text-zinc-300'
const link = 'font-bold text-blue-700 underline underline-offset-2 dark:text-blue-400'

export function LearnPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 p-4 sm:p-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Share market basics</h1>
        <p className={body}>The words and dates that matter when you hold shares listed on the Nepal Stock Exchange (NEPSE).</p>
      </header>

      <section>
        <h2 className={h2}>Getting started</h2>
        <p className={body}>
          To buy shares in Nepal you need a bank account, a demat account with a depository participant, a Meroshare login,
          and, for buying and selling on the market, an account with a licensed stockbroker. New company shares (IPOs) are
          applied for through your bank or Meroshare. <Link className={link} to="/calendar">See which IPOs are open</Link>.
        </p>
      </section>

      <section>
        <h2 className={h2}>Book close, bonus and right shares</h2>
        <p className={body}>
          A company pays a dividend or offers right shares to the people on its register at the <strong>book close</strong>.
          Buy early enough for the trade to settle before it, or you will not be counted. The market price is adjusted
          downwards afterwards, so a lower price the next day is not on its own a loss.
        </p>
        <p className={body}>
          A <strong>cash dividend</strong> is quoted as a percentage of the share’s face value, usually Rs 100, not of its
          market price. <strong>Bonus shares</strong> are free extra shares. <strong>Right shares</strong> are new shares
          offered to holders for a price, which you may take up or leave.{' '}
          <Link className={link} to="/dividends">Compare recent dividends</Link>.
        </p>
      </section>

      <section>
        <h2 className={h2}>What a sale costs</h2>
        <p className={body}>
          Selling carries a broker commission, a regulator’s fee, a depository charge and, on a profit, capital gains tax.
          The tax rate depends on how long you held the shares and has been revised by the government, so check the current
          rate. <Link className={link} to="/tools">Work out a sale</Link>.
        </p>
      </section>

      <section>
        <h2 className={h2}>Words you will see</h2>
        <dl className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
          {Object.entries(GLOSSARY)
            .filter(([term]) => term !== 'Cash dividend')
            .map(([term, meaning]) => (
              <div key={term} className="py-3 sm:grid sm:grid-cols-[9rem_1fr] sm:gap-4">
                <dt className="text-sm font-bold text-zinc-900 dark:text-white">{term}</dt>
                <dd className="text-sm leading-6 text-zinc-700 dark:text-zinc-300">{meaning}</dd>
              </div>
            ))}
        </dl>
      </section>
      <p className="text-xs text-zinc-600 dark:text-zinc-400">General information, not investment advice.</p>
    </div>
  )
}
