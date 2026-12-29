"""
Save the last session's full floorsheet and the busiest brokers per share.

Writes data/history/floorsheet/<session date>.csv.gz and data/reference/brokers.json.
The exchange only serves the latest session, so a missed day cannot be fetched later.
"""

import os
import sys
import time
from datetime import datetime
from pathlib import Path

import httpx

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from app.market import company_store, floorsheet  # noqa: E402
from app.trading.calendar import NEPAL_TZ  # noqa: E402

ATTEMPTS = 3


def capture(url: str, client=httpx) -> str:
    rows = client.get(f"{url}/Floorsheet", timeout=600).raise_for_status().json()
    summary = client.get(f"{url}/Summary", timeout=60).raise_for_status().json()
    total = summary.get("Total Transactions") if isinstance(summary, dict) else next(
        (r.get("value") for r in summary if "Total Transactions" in str(r.get("detail"))), None
    )
    session = floorsheet.complete_session(rows, total)
    if floorsheet.still_trading(session, datetime.now(NEPAL_TZ)):
        raise ValueError("the session has not closed")
    floorsheet.save(rows, session)
    company_store.write_json(
        company_store.BROKERS_FILE, {"session_date": session, "symbols": floorsheet.broker_summary(rows)}
    )
    company_store.write_json(company_store.ACCUMULATION_FILE, floorsheet.accumulation())
    return session


def main() -> int:
    url = os.getenv("NEPSE_API_URL", "").rstrip("/")
    if not url:
        print("NEPSE_API_URL is not set; the floorsheet needs it.")
        return 1
    for attempt in range(1, ATTEMPTS + 1):
        try:
            print(f"Floorsheet saved for {capture(url)}")
            return 0
        except Exception as error:
            print(f"Floorsheet attempt {attempt} failed: {type(error).__name__}: {error}", flush=True)
            if attempt < ATTEMPTS:
                time.sleep(120)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
