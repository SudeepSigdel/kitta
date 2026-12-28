"""
Fill the history database and keep it live.

    python automation/market_history.py backfill   # every symbol, as far back as the source goes
    python automation/market_history.py refresh    # the last few weeks, after a close
    python automation/market_history.py live       # run forever: poll while open, refresh after close
"""

import os
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from app.market import merolagani  # noqa: E402
from app.market.history_db import HistoryDB  # noqa: E402
from app.market.live import LiveSource  # noqa: E402
from app.trading.rules import MARKET_CLOSE, is_market_open, nepal_now  # noqa: E402
from automation.notify import notify  # noqa: E402

ALL_HISTORY_DAYS = 12_000
MINUTE_DAYS = 30
POLL_SECONDS = float(os.getenv("HISTORY_POLL_SECONDS", "20"))
# The source is someone else's website: one request at a time, with a gap.
REQUEST_GAP = 0.4


def symbols_to_track() -> list[str]:
    return ["NEPSE", *sorted(q["symbol"] for q in merolagani.fetch_market_summary()["quotes"])]


def sync(db: HistoryDB, symbols: list[str], days: int, minute_days: int = MINUTE_DAYS) -> list[str]:
    """Fetch and store daily (adjusted and raw) and minute bars. Returns the symbols that failed."""
    failed = []
    for number, symbol in enumerate(symbols, 1):
        try:
            for adjusted in (True, False):
                db.upsert_daily(symbol, merolagani.fetch_history(symbol, days, adjusted=adjusted), adjusted)
                time.sleep(REQUEST_GAP)
            minutes = merolagani.fetch_minutes(symbol, minute_days)
            db.upsert_minutes([(symbol, *bar) for bar in minutes])
            time.sleep(REQUEST_GAP)
        except Exception as exc:
            print(f"[history] {symbol}: {exc}", flush=True)
            failed.append(symbol)
        if number % 50 == 0 or number == len(symbols):
            print(f"[history] {number}/{len(symbols)} done, {len(failed)} failed", flush=True)
    return failed


class Recorder:
    """Turns successive market snapshots into minute bars and today's daily bar."""

    def __init__(self, db: HistoryDB):
        self.db = db
        self.day = None
        self.volume: dict[str, float] = {}

    def record(self, snapshot: dict, now: datetime) -> int:
        day = now.date().isoformat()
        # On a public holiday the source still shows the previous session.
        if snapshot.get("session_date") != day:
            return 0
        if day != self.day:
            self.day, self.volume = day, {}

        minute = now.replace(second=0, microsecond=0)
        rows, today = [], []
        for quote in snapshot["quotes"]:
            symbol, price, total = quote["symbol"], quote["price"], quote.get("volume") or 0
            # The first sighting has no earlier total to subtract from.
            traded = max(total - self.volume.get(symbol, total), 0)
            self.volume[symbol] = total
            rows.append((symbol, minute, price, price, price, price, traded))
            today.append((symbol, {"t": day, "o": quote.get("open"), "h": quote.get("high"),
                                   "l": quote.get("low"), "c": price, "v": total}))
        index = snapshot.get("index")
        if index and index.get("value"):
            value = index["value"]
            rows.append(("NEPSE", minute, value, value, value, value, 0))
            today.append(("NEPSE", {"t": day, "o": None, "h": index.get("high"), "l": index.get("low"),
                                    "c": value, "v": None}))

        self.db.upsert_minutes(rows, accumulate=True)
        for symbol, bar in today:
            # Today's bar is the same before and after corporate-action adjustment.
            self.db.upsert_daily(symbol, [bar], True)
            self.db.upsert_daily(symbol, [bar], False)
        return len(rows)


def live(db: HistoryDB) -> None:
    url = os.getenv("NEPSE_API_URL", "")
    source = LiveSource(url) if url else merolagani
    recorder = Recorder(db)
    if db.latest_day() is None:
        print("[history] empty database, backfilling", flush=True)
        sync(db, symbols_to_track(), ALL_HISTORY_DAYS)

    refreshed, failing = None, 0
    while True:
        now = nepal_now()
        try:
            if is_market_open(now):
                recorder.record(source.fetch_market_summary(), now)
                time.sleep(POLL_SECONDS)
            else:
                # Once a day after the close. Saturdays reload everything, because
                # bonus and rights issues rewrite adjusted prices back to listing.
                if now.time() > MARKET_CLOSE and refreshed != now.date():
                    days = ALL_HISTORY_DAYS if now.weekday() == 5 else 45
                    failed = sync(db, symbols_to_track(), days, minute_days=7)
                    if len(failed) > 20:
                        notify(f"History refresh failed for {len(failed)} symbols.")
                    refreshed = now.date()
                time.sleep(60)
            failing = 0
        except Exception as exc:
            failing += 1
            print(f"[history] {exc}", flush=True)
            if failing == 15:
                notify(f"History collector keeps failing: {type(exc).__name__}")
            time.sleep(POLL_SECONDS)


def main(command: str) -> int:
    db = HistoryDB(os.environ["TIMESCALE_URL"])
    db.create_schema()
    if command == "live":
        live(db)
    elif command in ("backfill", "refresh"):
        days = ALL_HISTORY_DAYS if command == "backfill" else 45
        sync(db, symbols_to_track(), days)
        print(f"[history] {db.coverage()}", flush=True)
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1] if len(sys.argv) > 1 else "live"))
