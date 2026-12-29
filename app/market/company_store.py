"""One JSON file per company under data/reference/company, written by the nightly job."""

import csv
import json
import os
import re
from datetime import date
from pathlib import Path
from typing import Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
NAMES_CSV = PROJECT_ROOT / "data" / "reference" / "symbol_company_names.csv"
COMPANY_DIR = PROJECT_ROOT / "data" / "reference" / "company"
ISSUES_FILE = PROJECT_ROOT / "data" / "reference" / "issues.json"
ACCUMULATION_FILE = PROJECT_ROOT / "data" / "reference" / "company" / "accumulation.json"
FUNDS_FILE = PROJECT_ROOT / "data" / "reference" / "funds.json"
BROKERS_FILE = PROJECT_ROOT / "data" / "reference" / "brokers.json"


def safe_name(symbol: str) -> Optional[str]:
    symbol = symbol.upper()
    return symbol if re.fullmatch(r"[A-Z0-9]{1,15}", symbol) else None


def read_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
    os.replace(temporary, path)


def read_company(symbol: str, root: Path = COMPANY_DIR) -> Optional[dict]:
    name = safe_name(symbol)
    return read_json(root / f"{name}.json") if name else None


def merge_company(symbol: str, fresh: dict, today: date, root: Path = COMPANY_DIR) -> dict:
    """Replace the sections that were read today; keep the others with their own dates."""
    name = safe_name(symbol)
    record = read_company(name, root) or {"symbol": name, "checked": {}}
    for section, value in fresh.items():
        record[section] = value
        record["checked"][section] = today.isoformat()
    write_json(root / f"{name}.json", record)
    return record


def upcoming(today: date, root: Path = COMPANY_DIR, issues: Path = ISSUES_FILE) -> list[dict]:
    """Book closures, meetings, IPOs and right share windows from today on, soonest first."""
    start = today.isoformat()
    events = {}

    def add(day, symbol, kind, detail, url=None):
        if day and day >= start:
            events[(day, symbol, kind)] = {"date": day, "symbol": symbol, "kind": kind, "detail": detail, "url": url}

    for path in sorted(root.glob("*.json")) if root.is_dir() else []:
        record = read_json(path)
        # The folder also holds files that are not about one company.
        if not record or "symbol" not in record:
            continue
        symbol = record["symbol"]
        for d in record.get("dividends") or []:
            parts = [f"{d[key]:g}% {word}" for key, word in (("cash_pct", "cash"), ("bonus_pct", "bonus")) if d.get(key)]
            add(d.get("book_close"), symbol, "book_close", " and ".join(parts) or "Dividend")
        for a in record.get("agms") or []:
            add(a.get("meeting_date"), symbol, "agm", a.get("name") or "General meeting")
            add(a.get("book_close"), symbol, "book_close", a.get("name") or "General meeting")
        for r in record.get("rights") or []:
            price = f" at Rs {r['price']:g}" if r.get("price") else ""
            detail = f"Right share {r.get('ratio') or ''}{price}".strip()
            add(r.get("book_close"), symbol, "book_close", detail, r.get("url"))
            # A window already open still matters until the day it closes.
            if r.get("closes") and r["closes"] >= start:
                if r.get("opens") and r["opens"] >= start:
                    add(r["opens"], symbol, "right_opens", detail, r.get("url"))
                add(r["closes"], symbol, "right_closes", detail, r.get("url"))
    for ipo in (read_json(issues) or {}).get("ipos") or []:
        if ipo.get("closes") and ipo["closes"] >= start:
            price = f" at Rs {ipo['price']:g}" if ipo.get("price") else ""
            detail = f"IPO of {ipo['name']}{price}"
            add(ipo.get("opens"), ipo["symbol"], "ipo_opens", detail, ipo.get("url"))
            add(ipo["closes"], ipo["symbol"], "ipo_closes", detail, ipo.get("url"))
    return sorted(events.values(), key=lambda e: (e["date"], e["symbol"], e["kind"]))


def latest_dividends(root: Optional[Path] = None) -> list[dict]:
    """Each company's newest declared dividend, from the two most recent fiscal years on record."""
    found = []
    for path in sorted((root or COMPANY_DIR).glob("*.json")):
        record = read_json(path) or {}
        rows = [d for d in record.get("dividends") or [] if d.get("fiscal_year")]
        if not rows:
            continue
        latest = max(rows, key=lambda d: d["fiscal_year"])
        if not (latest.get("cash_pct") or latest.get("bonus_pct")):
            continue
        profile = record.get("profile") or {}
        found.append(
            {
                "symbol": record.get("symbol") or path.stem,
                "fiscal_year": latest["fiscal_year"],
                "cash_pct": latest.get("cash_pct"),
                "bonus_pct": latest.get("bonus_pct"),
                "book_close": latest.get("book_close"),
                "face_value": profile.get("face_value"),
                "checked": (record.get("checked") or {}).get("dividends"),
            }
        )
    recent = sorted({d["fiscal_year"] for d in found}, reverse=True)[:2]
    return [d for d in found if d["fiscal_year"] in recent]


def names(root: Optional[Path] = None, listed: Optional[Path] = None) -> dict[str, str]:
    """Company names by symbol: the reference list, then whatever the nightly profiles add."""
    found = {}
    try:
        with open(listed or NAMES_CSV, encoding="utf-8", newline="") as handle:
            found = {r["symbol"]: r["company_name"] for r in csv.DictReader(handle) if r.get("company_name")}
    except (OSError, KeyError):
        pass
    for path in (root or COMPANY_DIR).glob("*.json"):
        record = read_json(path) or {}
        name = (record.get("profile") or {}).get("name") if isinstance(record, dict) else None
        if name:
            found[record.get("symbol") or path.stem] = name
    for fund in (read_json(FUNDS_FILE) or {}).get("funds", []):
        if fund.get("name"):
            found.setdefault(fund["symbol"], fund["name"])
    return found
