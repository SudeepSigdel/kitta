"""
MarketService: cached access to current market data.

One upstream snapshot covers every security, so users never fan out requests.
If the source fails, the last good value is served and marked stale: an old
price with a date on it is more useful than an error page.
"""

import csv
import threading
import time
from pathlib import Path
from typing import Callable, Optional

from app.logging_config import get_logger
from app.market import merolagani
from app.trading.rules import is_market_open, nepal_now

logger = get_logger(__name__)

SNAPSHOT_TTL_OPEN = 30.0
SNAPSHOT_TTL_CLOSED = 300.0
HISTORY_TTL = 15 * 60.0
COMPANY_TTL = 6 * 60 * 60.0
RETRY_AFTER_FAILURE = 30.0
MAX_CACHE_ENTRIES = 1000

NUMERIC_FUNDAMENTALS = (
    "shares_outstanding",
    "week52_high",
    "week52_low",
    "avg_120d",
    "avg_180d",
    "year_yield_pct",
    "eps",
    "pe",
    "book_value",
    "pbv",
    "dividend_pct",
)


class MarketService:
    def __init__(
        self,
        fundamentals_path: Path,
        source=merolagani,
        market_open: Callable[[], bool] = is_market_open,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.source = source
        self.market_open = market_open
        self.clock = clock
        self.fundamentals_path = fundamentals_path
        self._entries: dict[str, dict] = {}
        self._locks: dict[str, threading.Lock] = {}
        self._guard = threading.Lock()
        self._fundamentals: dict[str, dict] = {}
        self._fundamentals_mtime: Optional[float] = None

    def _cached(self, key: str, ttl: float, fetch: Callable[[], object]) -> Optional[dict]:
        """{"value", "fetched_at", "stale"} for key, or None if it has never been fetched."""
        with self._guard:
            lock = self._locks.setdefault(key, threading.Lock())
        with lock:
            now = self.clock()
            entry = self._entries.get(key)
            if entry and now < entry["expires"]:
                return entry if entry["value"] is not None else None
            try:
                value = fetch()
                entry = {
                    "value": value,
                    "fetched_at": nepal_now().isoformat(timespec="seconds"),
                    "stale": False,
                    "expires": now + ttl,
                }
            except Exception as exc:
                logger.warning("Market data fetch failed for %s: %s", key, exc)
                previous = entry or {"value": None, "fetched_at": None}
                entry = {**previous, "stale": True, "expires": now + RETRY_AFTER_FAILURE}
            with self._guard:
                self._entries[key] = entry
                while len(self._entries) > MAX_CACHE_ENTRIES:
                    self._entries.pop(next(iter(self._entries)))
            return entry if entry["value"] is not None else None

    def snapshot(self) -> Optional[dict]:
        ttl = SNAPSHOT_TTL_OPEN if self.market_open() else SNAPSHOT_TTL_CLOSED
        return self._cached("snapshot", ttl, self.source.fetch_market_summary)

    def history(self, symbol: str, days: int) -> Optional[dict]:
        def fetch():
            bars = self.source.fetch_history(symbol, days)
            if not bars:
                raise ValueError("no bars returned")
            return bars

        return self._cached(f"history:{symbol}:{days}", HISTORY_TTL, fetch)

    def company(self, symbol: str) -> Optional[dict]:
        return self._cached(f"company:{symbol}", COMPANY_TTL, lambda: self.source.fetch_company(symbol))

    def quote_symbols(self) -> set[str]:
        snapshot = self.snapshot()
        return {q["symbol"] for q in snapshot["value"]["quotes"]} if snapshot else set()

    def fundamentals(self) -> dict[str, dict]:
        """Nightly fundamentals table (scrapper/fundamentals_scraper.py), reloaded when it changes."""
        try:
            mtime = self.fundamentals_path.stat().st_mtime
        except FileNotFoundError:
            return {}
        if mtime != self._fundamentals_mtime:
            rows = {}
            with open(self.fundamentals_path, encoding="utf-8", newline="") as handle:
                for row in csv.DictReader(handle):
                    for field in NUMERIC_FUNDAMENTALS:
                        row[field] = float(row[field]) if row.get(field) else None
                    rows[row["symbol"]] = row
            self._fundamentals, self._fundamentals_mtime = rows, mtime
        return self._fundamentals
