"""
Keeps the data on a server current: runs the daily pipeline after the close.

On start it catches up if the price data is behind the last session, then runs
every day at PIPELINE_HOUR Nepal time. Sundays also retrain Random Forest.
"""

import os
import subprocess
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from app.trading.calendar import NEPAL_TZ, last_expected_trading_day  # noqa: E402
from automation.notify import notify  # noqa: E402

PIPELINE_HOUR = int(os.getenv("PIPELINE_HOUR", "18"))
FEATURES = PROJECT_ROOT / "data" / "processed" / "all_stocks_features.parquet"


def next_run(now: datetime, hour: int = PIPELINE_HOUR) -> datetime:
    target = now.replace(hour=hour, minute=0, second=0, microsecond=0)
    return target if target > now else target + timedelta(days=1)


def model_family(day: datetime) -> str:
    return "both" if day.weekday() == 6 else "xgboost"


def latest_data_date():
    import pandas as pd

    if not FEATURES.exists():
        return None
    return pd.read_parquet(FEATURES, columns=["Date"])["Date"].max().date()


def run_step(script: str, failure: str) -> None:
    command = [sys.executable, str(PROJECT_ROOT / "automation" / script)]
    if subprocess.run(command, cwd=PROJECT_ROOT).returncode != 0:
        notify(failure)


def save_floorsheet() -> None:
    run_step("floorsheet.py", "NEPSE floorsheet capture failed; a day not saved now cannot be fetched later.")


def run_pipeline() -> None:
    # First: the exchange serves only the latest session, and the rest takes long.
    save_floorsheet()
    family = model_family(datetime.now(NEPAL_TZ))
    command = [sys.executable, str(PROJECT_ROOT / "automation" / "daily_pipeline.py"), "--model-family", family]
    code = subprocess.run(command, cwd=PROJECT_ROOT).returncode
    print(f"[scheduler] pipeline finished with exit code {code}", flush=True)
    if code != 0:
        notify(f"NEPSE pipeline failed (exit code {code}). Data ends {latest_data_date()}.")

    run_step("capture_history.py", "NEPSE history capture failed; today's snapshot was not saved.")
    run_step("range_log.py", "NEPSE range log failed; today's forecasts were not recorded.")
    run_step("company_data.py", "Company news and dividend refresh failed; the site shows the earlier figures.")


def main() -> None:
    lock = PROJECT_ROOT / "data" / "processed" / ".daily_pipeline.lock"
    lock.unlink(missing_ok=True)  # nothing else runs here, so a leftover lock is from a killed container

    latest = latest_data_date()
    if latest is None or latest < last_expected_trading_day():
        print(f"[scheduler] data ends {latest}; catching up now", flush=True)
        run_pipeline()
    else:
        # A restart is a chance to pick up anything a stopped server missed.
        if not list((PROJECT_ROOT / "data" / "history" / "floorsheet").glob(f"{last_expected_trading_day()}*")):
            save_floorsheet()
        if not any((PROJECT_ROOT / "data" / "reference" / "company").glob("*.json")):
            run_step("company_data.py", "Company news and dividend refresh failed.")

    while True:
        target = next_run(datetime.now(NEPAL_TZ))
        print(f"[scheduler] next run {target:%Y-%m-%d %H:%M} NPT", flush=True)
        while datetime.now(NEPAL_TZ) < target:
            time.sleep(60)
        run_pipeline()


if __name__ == "__main__":
    main()
