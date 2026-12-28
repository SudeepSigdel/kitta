"""
Nightly fundamentals table for the screener: EPS, book value, dividends and so on.

Writes data/reference/fundamentals.csv. A symbol whose page fails keeps its
previous row, and the file is left alone if most pages fail.
"""

import argparse
import csv
import logging
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(1, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from universe import DEFAULT_REFERENCE_DIR, load_universe_symbols  # noqa: E402

from app.market.merolagani import fetch_company  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)-8s  %(message)s", datefmt="%H:%M:%S")
log = logging.getLogger(__name__)

FIELDS = [
    "symbol", "sector", "shares_outstanding", "week52_high", "week52_low", "avg_120d", "avg_180d",
    "year_yield_pct", "eps", "eps_period", "pe", "book_value", "pbv", "dividend_pct", "dividend_period",
]


def load_previous(path: str) -> dict:
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8", newline="") as handle:
        return {row["symbol"]: row for row in csv.DictReader(handle)}


def scrape(symbols, path: str, delay: float, fetch=fetch_company, min_success: float = 0.5) -> int:
    rows = load_previous(path)
    fetched = 0
    for done, symbol in enumerate(symbols, 1):
        try:
            facts = fetch(symbol)
            rows[symbol] = {"symbol": symbol, **{field: facts.get(field) for field in FIELDS[1:]}}
            fetched += 1
        except Exception as exc:
            log.warning("[%s/%s] %s: %s", done, len(symbols), symbol, exc)
        time.sleep(delay)

    if not symbols or fetched / len(symbols) < min_success:
        log.error("Only %s of %s pages parsed; keeping the existing file.", fetched, len(symbols))
        return 1

    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    temporary = f"{path}.tmp"
    with open(temporary, "w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows[symbol] for symbol in sorted(rows))
    os.replace(temporary, path)
    log.info("Fundamentals written: %s fetched, %s rows", fetched, len(rows))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", default=os.path.join(DEFAULT_REFERENCE_DIR, "fundamentals.csv"))
    parser.add_argument("--symbols", default="", help="Comma separated; default is the NEPSE universe.")
    parser.add_argument("--delay", type=float, default=0.4, help="Seconds between requests.")
    args = parser.parse_args()
    symbols = [s.strip().upper() for s in args.symbols.split(",") if s.strip()] or load_universe_symbols(
        DEFAULT_REFERENCE_DIR
    )
    return scrape(symbols, args.out, args.delay)


if __name__ == "__main__":
    raise SystemExit(main())
