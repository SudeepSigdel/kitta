# Releasing the `overnight` branch

Nothing here has been run. When this was written, `main` was at
`32782b4b323c7cdde573e02acfdecbcf22a36eeb`. The server may be on a different
commit: record its own in step 2 and roll back to that.

## Urgent, separate from the release: check the sign-in key

The repository is public, including the default and example keys. A server running on
either, or on a short key, lets anyone forge a sign-in for any account. This can be
checked and fixed on the **current live version**; do not merge, pull or build for it.

On the Oracle server:

```bash
cd ~/kitta
docker compose -f docker-compose.oracle.yml exec -T backend python -c 'import os;k=next((v for n,v in os.environ.items() if n.upper()=="SECRET_KEY"),"").strip();print("WEAK" if len(k)<32 or "change-in-production" in k.lower() else "ok")'
```

It reads the key the running backend actually has and prints only `ok` or `WEAK`.
If it prints `ok`, stop here. If it prints `WEAK`:

```bash
cp -p .env ~/kitta-env.backup && chmod 600 ~/kitta-env.backup
sed -i -E '/^[[:space:]]*(export[[:space:]]+)?[Ss][Ee][Cc][Rr][Ee][Tt]_[Kk][Ee][Yy][[:space:]]*[=:]/d' .env
printf '\nSECRET_KEY=%s\n' "$(openssl rand -hex 32)" >> .env
docker compose -f docker-compose.oracle.yml up -d --no-deps --no-build --force-recreate backend
```

Then confirm:

1. The first command again prints `ok`.
2. `docker compose -f docker-compose.oracle.yml ps backend` shows it up (healthy after a moment).
3. Reload the site where you were signed in: it should ask you to log in again.
4. Log in; your watchlist and paper account should be there.

Only the backend signs and checks logins, so no other service needs recreating. If the old
Azure server still runs the backend, check it the same way (its compose file is
`docker-compose.prod.yml`). A new key ends forged sessions; it does not undo anything already
done with one. If step 2 fails, restore with `cp ~/kitta-env.backup .env` and run the last
command again.

## Start here

The release will not start without a good sign-in key: do the urgent step above first.

1. **Visitors get:** the price first (about 3 s instead of 5 to 6 on a simulated slow phone), a new stock page, price alerts, a typical 10-day range, dividend records with backup, and the 15% daily limit.
2. **You decide:** whether to merge, push (this publishes the website) and update the server; and which capital gains tax rate to trust (My shares starts at the unconfirmed 5% / 3.75%, paper trading uses 7.5% / 5%).
3. **Untested:** the server itself (the database, dependency and image files are unchanged from `main`, and the server is ARM and already runs Kitta, so no migration or new ARM build risk is expected; in step 2 also run `git fetch --depth 1 origin main` then `git diff --stat HEAD origin/main -- requirements*.txt 'Dockerfile*' alembic app/db_models.py` and stop if it lists anything), a real phone and network, a real notification, a market-hours session, and the fee and tax rates against an official notice.
4. **Time:** none of the release steps has been timed on the server, so no figure is given; the server builds its images itself, and the range log first runs at 18:00 Nepal time.
5. **If it goes wrong:** follow "Rolling back" below, to the server commit you record in step 2.

## What changes

- **Daily limit 15%** (from 20 April 2026): paper-trading band, history cleaner, and
  adjusted moves no longer shown as gains or losses.
- **Stock page:** price, change, date and chart first; model closed at the end.
- **New:** price alerts (while the app is open), typical 10-day range, stale-price
  notice, choosable capital gains rate, explanations of market words.
- **My shares:** record dividends, bonus and rights; download and restore a backup.
- **Speed:** price shown first; last figures kept on the device and marked with their date.
- **Range log:** the nightly job records each range and scores it ten sessions later
  (`/srv/nepse/data/history/range_scores.csv`).
- **Model wording:** experiment, no percentages or buy/sell advice; corrected test table.
- **Fixes:** contrast, keyboard, headings, not-found page, "Unrated" on stock pages.

## Before

1. Read the two open questions at the bottom.
2. `python -m pytest -q`, and in `frontend/`: `npm test`, `npm run type-check`, `npm run build`.
3. Pick a time outside market hours (Monday to Friday, 11:00 to 15:00 Nepal time)
   and not around the 18:00 data update.

## Order

1. **Merge `overnight` into `main` and push.** This publishes the website
   (Cloudflare Pages). It does **not** update the server: the deploy step in
   `deploy.yml` skips because the Oracle secrets are not set. The new website works
   with the old server; the range panel stays hidden until step 4.
2. **On the Oracle VM, record where it stands.** `cd ~/kitta`, then:
   - `git status`: if it lists changed files, stop. `git reset --hard` in step 3
     would erase them. Save them first (`git diff > ~/server-local-changes.patch`).
   - `git rev-parse HEAD`: write this down. It is what you roll back to.
   - `grep STATE_DIR .env`: the data folder. No line means `/srv/nepse`, which the
     commands below assume.
3. **Back up.**
   ```bash
   mkdir -p ~/before-release
   cp -a /srv/nepse/data /srv/nepse/outputs .env ~/before-release/
   # Accounts, holdings, watchlists and paper trading live in the database named in .env
   url=$(grep '^DATABASE_URL=' .env | cut -d= -f2- | tr -d "\"'" | sed 's/^postgresql+[a-z0-9]*:/postgresql:/')
   docker run --rm postgres:18 pg_dump "$url" > ~/before-release/database.sql
   ls -lh ~/before-release/database.sql   # an empty file means the dump failed
   ```
   `before-release/.env` holds secrets; keep it on the server. The price-history
   database (TimescaleDB) is not backed up: this release does not change how it is
   written, and it can be reloaded from source.
4. **Update the server:**
   `git fetch --depth 1 origin main && git reset --hard origin/main && docker compose -f docker-compose.oracle.yml up -d --build backend worker history nepseapi`
5. **After the 18:00 update**, the data has been re-cleaned with the correct limit
   and the models retrained. Check `docker compose -f docker-compose.oracle.yml logs worker`
   for "pipeline finished with exit code 0".

## Check

- `https://kitta-api.sudeepsigdel.com.np/api/status` says `"healthy": true`.
- `/api/range/NABIL` returns a low and a high; the NABIL page shows the panel.
- A stock page's model section gives a reading, not "No model reading is available".
- During market hours: prices move; no out-of-date banner; `/trade` shows a 15% band.
- On a real phone: set a price alert and allow notifications; swipe past the home chart.
- Sign in with Google.
- In My shares: download a backup, change something, restore it.
- Open the site twice on a phone: the second visit should be quicker (asset files are kept).
- After the first nightly run: the worker log says `range forecasts logged: ...`.

## Rolling back

- **Website:** in Cloudflare Pages, roll back to the previous deployment; or
  `git revert` the merge and push.
- **Server:** on the VM, with the commit you wrote down in step 2:
  `cd ~/kitta && git reset --hard <that commit> && docker compose -f docker-compose.oracle.yml up -d --build backend worker history nepseapi`
  No database or dependency changes are in this release, so none need undoing.
- **Data:** `docker compose -f docker-compose.oracle.yml stop worker`, copy
  `~/before-release/data/processed` back over `/srv/nepse/data/processed`, then
  `... start worker`. The next nightly run rebuilds it anyway.
- **Database:** restore `database.sql` only if accounts or trades were damaged; it
  discards everything done since the backup.
- **Mixed versions are fine both ways.** The new website works with the old server
  (no range panel). The old website was run locally against the new server, signed
  out and in: pages loaded without failed requests. Its trade screen still says
  "±10%" above a band that is now 15%.

## Open questions

1. **Capital gains tax.** Only ShareSansar (22 September 2026) was found for 5% /
   3.75%; no official text. The site says "unconfirmed" and lets people change it.
   Paper trading still uses 7.5% / 5%. A recent broker bill settles it.
2. **Broker commission.** Published tables disagree on the middle tiers; unchanged.

## Known limits

- Dividend tracking has no book-close dates and only the latest bonus, so the holder
  confirms each entry. Bonus and right share costs are estimates.
- On a simulated slow connection (400 ms, 400 kbit/s) the first price took about
  3.1 to 3.2 s; the 90 KB app download is what remains.
- A price adjustment where the exchange resets the base price and the move stays
  within 15% cannot be told apart from trading.
- The range model was tested once on 2024-2026; watch how often prices fall inside
  it (it should be about 8 in 10). Retrain with `python experiments/train_range.py`.
