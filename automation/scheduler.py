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


def run_pipeline() -> None:
    family = model_family(datetime.now(NEPAL_TZ))
    command = [sys.executable, str(PROJECT_ROOT / "automation" / "daily_pipeline.py"), "--model-family", family]
    code = subprocess.run(command, cwd=PROJECT_ROOT).returncode
    print(f"[scheduler] pipeline finished with exit code {code}", flush=True)
    if code != 0:
        notify(f"NEPSE pipeline failed (exit code {code}). Data ends {latest_data_date()}.")

    capture = [sys.executable, str(PROJECT_ROOT / "automation" / "capture_history.py")]
    if subprocess.run(capture, cwd=PROJECT_ROOT).returncode != 0:
        notify("NEPSE history capture failed; today's snapshot was not saved.")

    ranges = [sys.executable, str(PROJECT_ROOT / "automation" / "range_log.py")]
    if subprocess.run(ranges, cwd=PROJECT_ROOT).returncode != 0:
        notify("NEPSE range log failed; today's forecasts were not recorded.")


def main() -> None:
    lock = PROJECT_ROOT / "data" / "processed" / ".daily_pipeline.lock"
    lock.unlink(missing_ok=True)  # nothing else runs here, so a leftover lock is from a killed container

    latest = latest_data_date()
    if latest is None or latest < last_expected_trading_day():
        print(f"[scheduler] data ends {latest}; catching up now", flush=True)
        run_pipeline()

    while True:
        target = next_run(datetime.now(NEPAL_TZ))
        print(f"[scheduler] next run {target:%Y-%m-%d %H:%M} NPT", flush=True)
        while datetime.now(NEPAL_TZ) < target:
            time.sleep(60)
        run_pipeline()


if __name__ == "__main__":
    main()
