const h2 = 'mt-6 text-lg font-bold text-zinc-900 dark:text-white'
const body = 'mt-2 max-w-prose text-sm leading-6 text-zinc-700 dark:text-zinc-300'

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6">
      <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Privacy</h1>
      <p className={body}>Kitta is an independent, non-commercial project. It shows no adverts and sells no data.</p>

      <h2 className={h2}>Kept only on your device</h2>
      <p className={body}>
        Without an account, your holdings, sales, dividend entries, family members’ names, price alerts, watchlist and
        chart drawings stay in this browser or app. They are not sent to us. Clearing the browser’s data or removing the
        app deletes them, so keep a backup from the My shares page.
      </p>

      <h2 className={h2}>If you make an account</h2>
      <p className={body}>
        We store your email address, a scrambled (hashed) form of your password or your Google sign-in, your watchlist,
        the positions you enter in the exit tracker and your paper-trading activity. The paper-trading leaderboard is
        public and shows your account’s chosen name, never your email.
      </p>

      <h2 className={h2}>Ordinary web traffic</h2>
      <p className={body}>
        Like any website, our server and the network that delivers the site (Cloudflare) see your IP address and which
        pages and figures were asked for, to run the service and stop abuse.
      </p>

      <h2 className={h2}>Deleting your account</h2>
      <p className={body}>
        Ask through the project’s page on{' '}
        <a className="font-bold underline underline-offset-2" href="https://github.com/SudeepSigdel/kitta" target="_blank" rel="noreferrer">GitHub</a>.
        Do not put your email address in a public issue; ask for a private way to send it.
      </p>
    </div>
  )
}
