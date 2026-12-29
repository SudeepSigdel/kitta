# Collected data

The `worker` service runs these each evening (`automation/scheduler.py`). The site shows
the date each part was read and says when it may be out of date.

| Script | From | Writes | Notes |
|---|---|---|---|
| `floorsheet.py` | NEPSE, through the local API | `data/history/floorsheet/<date>.csv.gz`, `data/reference/brokers.json` | Runs first. Only the latest session is served, so a missed day is lost. Saved only when the trade count matches the exchange's and the session has closed. About 1 MB a day. |
| `company_data.py` | ShareSansar and NEPSE | `data/reference/company/<SYMBOL>.json`, `data/reference/issues.json` | Dividends, book closures, meetings, right shares, IPOs, mutual fund NAV (`funds.json`), headlines, ownership. One request a second; takes a long while. A part that fails keeps its old value and date. |

ShareSansar has no published rule on automated access that we found, which is not the same
as permission. Kitta keeps facts, headline text and a link back, never article text, and
is non-commercial. Ask them; if they refuse, remove `company_data.py` from the scheduler.

Not collected yet: Nepal Rastra Bank interest and liquidity figures, and none of this is
used by the models. Both need some months of history and a test first.
