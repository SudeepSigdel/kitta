# Releasing the `overnight` branch

Nothing here has been run. `main` is at `32782b4323c7cdde573e02acfdecbcf22a36eeb`;
keep that for rolling back.

## What changes

- **Daily limit 15%** (from 20 April 2026): paper-trading band, history cleaner, and
  adjusted moves no longer shown as gains or losses.
- **Stock page:** price, change, date and chart first; model closed at the end.
- **New:** price alerts (while the app is open), typical 10-day range, stale-price
  notice, choosable capital gains rate, explanations of market words.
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
   with the old server; the range panel stays hidden until step 3.
2. **On the Oracle VM, back up the data:**
   `cp -a /srv/nepse/data/processed ~/processed-before-release`
3. **Update the server:**
   `cd ~/kitta && git fetch --depth 1 origin main && git reset --hard origin/main && docker compose -f docker-compose.oracle.yml up -d --build backend worker history nepseapi`
4. **After the 18:00 update**, the data has been re-cleaned with the correct limit
   and the models retrained. Check `docker compose -f docker-compose.oracle.yml logs worker`
   for "pipeline finished with exit code 0".

## Check

- `https://kitta-api.sudeepsigdel.com.np/api/status` says `"healthy": true`.
- `/api/range/NABIL` returns a low and a high; the NABIL page shows the panel.
- A stock page's model section gives a reading, not "No model reading is available".
- During market hours: prices move; no out-of-date banner; `/trade` shows a 15% band.
- On a real phone: set a price alert and allow notifications; swipe past the home chart.
- Sign in with Google.

## Rolling back

- **Website:** in Cloudflare Pages, roll back to the previous deployment; or
  `git revert` the merge and push.
- **Server:** on the VM,
  `cd ~/kitta && git fetch --depth 1 origin 32782b4323c7cdde573e02acfdecbcf22a36eeb && git reset --hard FETCH_HEAD`,
  then the same `docker compose ... up -d --build` command.
- **Data:** stop the worker, copy `~/processed-before-release` back over
  `/srv/nepse/data/processed`, start it. Otherwise the next run overwrites it anyway.

## Open questions

1. **Capital gains tax.** Only ShareSansar (22 September 2026) was found for 5% /
   3.75%; no official text. The site says "unconfirmed" and lets people change it.
   Paper trading still uses 7.5% / 5%. A recent broker bill settles it.
2. **Broker commission.** Published tables disagree on the middle tiers; unchanged.

## Known limits

- A price adjustment where the exchange resets the base price and the move stays
  within 15% cannot be told apart from trading.
- The range model was tested once on 2024-2026; watch how often prices fall inside
  it (it should be about 8 in 10). Retrain with `python experiments/train_range.py`.
