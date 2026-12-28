"""
Save each session's whole-market snapshot, so history accumulates on our own disk.

Writes data/history/<kind>/<session date>.csv.gz for quotes, sectors, brokers and
sub-indices. Running it twice in a day replaces that day's files.
"""

import csv
import gzip
import os
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from app.market import merolagani  # noqa: E402
from app.market.live import LiveSource  # noqa: E402

KINDS = ("quotes", "sectors", "brokers", "sub_indices")


def capture(snapshot: dict, root: Path) -> list[Path]:
    written = []
    for kind in KINDS:
        rows = snapshot.get(kind) or []
        if not rows:
            continue
        path = root / kind / f"{snapshot['session_date']}.csv.gz"
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix(".tmp")
        with gzip.open(temporary, "wt", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=list(rows[0]), extrasaction="ignore")
            writer.writeheader()
            writer.writerows(rows)
        os.replace(temporary, path)
        written.append(path)
    return written


def main() -> int:
    url = os.getenv("NEPSE_API_URL", "")
    snapshot = (LiveSource(url) if url else merolagani).fetch_market_summary()
    written = capture(snapshot, PROJECT_ROOT / "data" / "history")
    print(f"Captured {snapshot['session_date']}: {', '.join(p.parent.name for p in written)}")
    return 0 if written else 1


if __name__ == "__main__":
    raise SystemExit(main())
