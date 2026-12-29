"""
Refresh every traded company's dividends, meetings, right shares, headlines and profile.

One file per company in data/reference/company. A part that cannot be read keeps its
earlier value and date, so the site can say how old it is.
"""

import os
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Optional

import httpx

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from app.market import company_store, sharesansar  # noqa: E402
from app.trading.calendar import NEPAL_TZ  # noqa: E402

GIVE_UP_AFTER = 15  # failures in a row: the site is down or refusing us


def parse_profile(details: dict) -> dict:
    security = details.get("security") or {}
    return {
        "name": security.get("securityName"),
        "listing_date": security.get("listingDate"),
        "face_value": security.get("faceValue"),
        "isin": security.get("isin"),
        "listed_shares": details.get("stockListedShares"),
        "paid_up_capital": details.get("paidUpCapital"),
        "public_pct": details.get("publicPercentage"),
        "promoter_pct": details.get("promoterPercentage"),
    }


def traded_symbols(url: str, client=httpx) -> list[str]:
    rows = client.get(f"{url}/PriceVolume", timeout=120).raise_for_status().json()
    return sorted({s for r in rows if (s := company_store.safe_name(str(r.get("symbol", ""))))})


def fetch_profile(url: str, symbol: str) -> Optional[dict]:
    try:
        response = httpx.get(f"{url}/CompanyDetails", params={"symbol": symbol}, timeout=60)
        profile = parse_profile(response.raise_for_status().json())
    except (httpx.HTTPError, ValueError, AttributeError):
        return None
    return profile if profile["name"] else None


def refresh(symbols, client, today, profile=lambda symbol: None, root=company_store.COMPANY_DIR) -> int:
    done = failed_in_a_row = failed = 0
    for symbol in symbols:
        fresh = {}
        try:
            fresh = client.company(symbol) or {}
            failed_in_a_row = 0
        except (httpx.HTTPError, ValueError) as error:
            failed += 1
            failed_in_a_row += 1
            print(f"{symbol}: {type(error).__name__}", flush=True)
        facts = profile(symbol)
        if facts:
            fresh["profile"] = facts
        if fresh:
            company_store.merge_company(symbol, fresh, today, root)
            done += 1
        if failed_in_a_row >= GIVE_UP_AFTER:
            print("Too many failures in a row; stopping.")
            return 1
    print(f"Company data: {done} of {len(symbols)} updated, {failed} pages failed")
    return 0 if symbols and failed <= len(symbols) / 2 else 1


def refresh_list(name: str, read, today, path) -> None:
    """A failed or empty read keeps the earlier list."""
    try:
        items = read()
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError) as error:
        print(f"{name} list: {type(error).__name__}", flush=True)
        return
    if items:
        company_store.write_json(path, {"checked": today.isoformat(), name: items})


def main() -> int:
    url = os.getenv("NEPSE_API_URL", "").rstrip("/")
    if not url:
        print("NEPSE_API_URL is not set.")
        return 1
    started = time.monotonic()
    client, today = sharesansar.Client(), datetime.now(NEPAL_TZ).date()
    refresh_list("ipos", client.ipos, today, company_store.ISSUES_FILE)
    refresh_list("funds", client.funds, today, company_store.FUNDS_FILE)
    code = refresh(traded_symbols(url), client, today, lambda s: fetch_profile(url, s))
    print(f"Took {(time.monotonic() - started) / 60:.0f} minutes")
    return code


if __name__ == "__main__":
    raise SystemExit(main())
