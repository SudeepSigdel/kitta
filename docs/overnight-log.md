# Overnight work, branch `overnight` (nothing pushed or deployed)

## 29 December 2026
- ML baseline and stress test: see `ml-findings.md`. No model adopted.
- Accessibility: automated check (axe) of 11 pages in light and dark at phone and
  desktop widths found no violations after fixes; keyboard pass found no traps.
  Added: skip link, chart focus ring, not-found page. No lint is configured; there
  are no frontend tests. Chart drawing still needs a mouse or touch.
- Fixed four faults in the baseline test; one had produced a false +0.18%. See
  "Correction" in `ml-findings.md`.
- Site wording: model scores shown as High/Middle/Low, not percentages; no buy or
  sell advice; model picks removed from the home page; "Signals" is now "Model
  experiment" under More; track record page corrected.
- Found and fixed: the single-stock endpoint returned sentences where the site
  expected verdict codes, so stock pages could not label them. Needs a backend
  deploy to take effect.
- For the user: none of this is live. Decide whether to merge `overnight`.

## Second batch: tax rate, data freshness, frontend tests, price alerts, horizon test

- **Capital gains rate: unconfirmed, so the user chooses it.** Only one established
  outlet (ShareSansar, 22 Sep 2026) was found for 5% / 3.75%; no Gazette, IRD,
  SEBON, NEPSE or CDSC text could be read. The site defaults to that pair, says it
  is unconfirmed, offers 10/7.5 and 7.5/5 or any other value, and shows the result
  under each. The server stays at 7.5/5 (in force until July 2026), so the
  historical backtest is unchanged. One rule fixed: exactly 365 days is short term.
- **Commission tiers not confirmed** (published tables disagree); left as they were.
- **Stale prices:** polite status banner; holiday gaps worded as a possibility; a
  failed check never implies the prices are current.
- **Price alerts:** kept in the browser, checked about once a minute while the app
  is open. They cannot reach a closed app; that needs server push.
- **Tests:** `npm test` (Vitest, 38) and pytest (177 passed, 1 skipped). Shared fee
  cases in `tests/fixtures/fee_cases.json` run in both languages.
- **20/60-day test:** plan committed before running; both horizons failed.
- **Checked:** type-check, build, axe on 11 pages in both themes and both widths
  (0 violations), and the new screens with an alert firing and the status request
  blocked. Not checked: a real phone, real notifications, a live holiday.

## Third batch

- Found the daily limit is 15% since 20 April 2026, not 10%. Fixed band, cleaner and
  labels; reran the tests (conclusions unchanged).
- Stock page reordered; paper trading states its tax rate.
- Typical 10-day range: test written down first, passed, shipped to this branch.
- Also fixed: the 20/60-day intervals had used 30-day blocks.
- First-time user pass: explanations in place, screener presets say what they select,
  movers tab renamed. Slow connection (400 ms, about 400 kbit/s, cache off, one run
  each): home shows a price after about 5 to 6.5 s, a stock page after about 7 s.
  Not improved in any measurable way.
- `docs/release-checklist.md` written; nothing in it has been run.

## Fourth batch

- Checklist: rollback commit was mistyped; now copied from git, records the server's
  own commit, backs up the database. Old website run against the new server: works.
- Speed, five alternating cold runs each, simulated 400 ms and 400 kbit/s: home
  6.0 s to 3.2 s, stock page 4.8 s to 3.05 s (medians, time to first price). Part of
  the old figure was my own regression (the chart library in the first download).
  Asset caching added for return visits; not measurable locally.
- Bonus shares were never read from the company page; now the latest one is.
  "1-year yield" is a price change and says so.
- My shares: dividend, bonus and rights entries; backup and restore. A holding
  changes only after the holder confirms a before and after.
- Holdings no longer read "Rs 0.00" while prices are missing.
- Range forecasts are logged nightly and scored when due.

Checks run afterwards, with the machine to itself (5 GB RAM free before and after timing):

- Time to first price, five alternating cold runs each, medians: home 6.01 s to 3.17 s,
  stock page 4.74 s to 3.05 s. Return visits 3.17 s and 3.03 s. Under 3 s was not
  reached: the prices arrive by about 1.9 s, but the 90 KB app script only finishes at
  about 3.1 s on this simulated line.
- Backend 187 passed, 1 skipped; frontend 61 passed; production build succeeds;
  accessibility pass: no violations.
- Dividends and backup on phone and desktop widths: a damaged file, a bare list and an
  unknown version change nothing; restore asks first and replaces (never merges); a
  download and restore gives identical data.
- Range coverage 2024 to 2026 (target 80%): calm, middle and volatile days 83.5%,
  86.9%, 82.5%; calm to volatile stocks 85.6% to 83.0%; sectors 81.9% to 89.0%;
  years 80.2%, 85.8%, 88.2%. No group falls below target, so the panel is unchanged.
  Ranges are if anything a little wide lately. Single stocks were not examined.

Not verified: a real phone or slow network; a real notification; asset caching on
Cloudflare; the range log and panel on the server; the Docker image since these
changes; a market-hours session; tax and commission rates.

## Last pass: review of the whole branch

Read `main..overnight` again for money arithmetic, saved browser data, API changes, new
code that touches the network or files, dead code and claims. Fixed:

- A dividend percentage such as 0.53 could be blanked while typing.
- Cost per share after cash could go negative after selling shares; now not shown then.
- Holder's entries were stored as if they were a disposable cache, a damaged entry would
  have broken the page, and a backup with non-numbers was accepted.
- Home promised a value "after fees and tax" (it shows market value) and waited forever
  for a share with no price. The range panel now says "at least about 8 times in 10".
- The RSI explanation gave 35 as the usual oversold line; it is 30 (the screener uses 35).

Holdings saved by the current site load unchanged; new API fields are additions. Left as
it is: totals in My shares silently cover only shares that have a price, as before.

Both images rebuilt from the branch and run locally on a throwaway copy (SQLite, port
8123): health, stock, history, overview and range answered, also after a restart; unknown
range gives 404; the range log ran in the worker (99, then 0). `/api/status` said "signal
data is behind" because the committed data stops at 29 September. Not run: the nightly
pipeline inside the container, Postgres migrations, ARM.
Tests: backend 187 passed, 1 skipped; frontend 66 passed.

## Release risks closed

- My shares and Home now say which holdings have no price and are left out of the totals,
  the tax comparison and the sector split, and which adjusted prices "Today" leaves out.
- Database: no table, migration or model file differs from `main`, so there is no upgrade
  to rehearse and a rollback meets the same schema.
- ARM: the server is ARM and runs `main`; requirements, Dockerfiles, compose and deploy
  files are identical on this branch. No emulated build was run.
- On commit d2506a6: backend 187 passed, 1 skipped; frontend 69 passed; accessibility
  pass over 16 pages (now including My shares, watchlist, paper and trade, signed out),
  both themes, phone and desktop: no violations.

## Signed-in pages

Run on a local copy: throwaway SQLite, accounts made by email sign-up, a test-only
launcher that sets NABIL's "live" price and marks the market open. No Google login, live
server or real database.

Money, checked by hand against the fee code and the page: buy 100 at 500 (pay 50,187.50);
sell 40 at 560 (receive 22,124.80, gain 2,049.80); sell 30 at 440 (receive 13,125.50,
loss 1,930.75); cash, equity, reservation, realized total and fees all matched. Limits
at -15.2% and +15.2% rejected, -14% queued, +15% accepted. Another account and a signed
out visitor got 404 / 401 on reading, resetting, ordering, cancelling and deleting.

Fixed:
- Production ran with the public default sign-in key if none was set. It now refuses.
- A server that could not be reached signed you out; an expired session did not.
- A failed load looked like an empty account (including "open your first paper account").
- Failed watchlist and holding changes were silent.
- Importing browser watchlist/holdings into an account deleted them even if it failed.
- Sell estimate could differ from the fill by a paisa.
- "The market 0.00%" with no stock compared; contrast, table headers, a table that could
  not be scrolled by keyboard, buy/sell selection and two unlabelled fields.

Left as they are: the public leaderboard shows account names and masked emails
(`al***@example.com`); the sign-in token is kept in browser storage and stays valid until
it expires, also after signing out.

Not done: Google sign-in, a real screen reader, settlement of queued orders in a browser,
phone hardware.

The first key check written for the checklist passed the public example value. Replaced
with one that reads the running backend's key, tested through Compose with a missing,
empty, example, default, short, quoted, spaced and duplicated key, and made an urgent step
of its own. Startup now requires 32 characters and refuses the example values. The live
server was not contacted.

