"""
Live market source: a self-hosted NepseAPI-Unofficial server first, Merolagani behind it.

The exchange's data (prices, totals, indices, open/closed) comes from NepseAPI.
Merolagani fills what NepseAPI lacks (sector and broker activity, and the day's
open/high/low after the close) and takes over entirely when NepseAPI fails.
History and company fundamentals always come from Merolagani: NepseAPI keeps
only about a year of prices and no EPS, P/E or dividends.
"""

from typing import Callable, Optional

import httpx

from app.logging_config import get_logger
from app.market import merolagani
from app.market.merolagani import _num

logger = get_logger(__name__)

TIMEOUT = 8.0


def _first(row: dict, *keys: str) -> Optional[float]:
    for key in keys:
        value = _num(row.get(key))
        if value is not None:
            return value
    return None


def parse_quotes(price_volume: list, live_market: list) -> list[dict]:
    """
    One row per security. PriceVolume lists everything that traded; LiveMarket
    (empty outside trading hours) is fresher and carries the day's range.
    """
    live = {str(r.get("symbol", "")).upper(): r for r in live_market or []}
    rows = {str(r.get("symbol", "")).upper(): r for r in price_volume or []}
    quotes = []
    for symbol in sorted(set(rows) | set(live)):
        row = {**rows.get(symbol, {}), **live.get(symbol, {})}
        price = _first(row, "lastTradedPrice", "closePrice")
        if not symbol or not price:
            continue
        previous = _num(row.get("previousClose"))
        change_pct = _num(row.get("percentageChange"))
        if change_pct is None and previous:
            change_pct = (price / previous - 1) * 100
        quotes.append(
            {
                "symbol": symbol,
                "price": price,
                "change": round(price - previous, 2) if previous else None,
                "change_pct": round(change_pct, 2) if change_pct is not None else None,
                "open": _num(row.get("openPrice")),
                "high": _num(row.get("highPrice")),
                "low": _num(row.get("lowPrice")),
                "volume": _first(row, "totalTradeQuantity"),
                "turnover": _first(row, "totalTradeValue", "totalTradedValue"),
            }
        )
    return quotes


def parse_totals(summary: dict) -> dict:
    keys = {
        "turnover": "Total Turnover Rs:",
        "volume": "Total Traded Shares",
        "transactions": "Total Transactions",
        "securities_traded": "Total Scrips Traded",
        "market_cap": "Total Market Capitalization Rs:",
        "float_market_cap": "Total Float Market Capitalization Rs:",
    }
    totals = {name: _num(summary.get(key)) for name, key in keys.items()}
    # The exchange sends zero for these while trading is on. A market is never worth nothing.
    for name in ("market_cap", "float_market_cap"):
        totals[name] = totals[name] or None
    return totals


def parse_indices(indices: dict, sub_indices: dict) -> tuple[Optional[dict], list[dict]]:
    main = (indices or {}).get("NEPSE Index")
    index = None
    if main:
        value = _first(main, "currentValue", "close")
        if value:
            index = {
                "value": value,
                "change": _num(main.get("change")),
                "change_pct": _num(main.get("perChange")),
                "high": _num(main.get("high")),
                "low": _num(main.get("low")),
            }
    subs = [
        {"index": name, "value": _num(row.get("currentValue")), "change_pct": _num(row.get("perChange"))}
        for name, row in (sub_indices or {}).items()
    ]
    return index, sorted(subs, key=lambda r: r["change_pct"] or 0, reverse=True)


def _breadth(quotes: list[dict]) -> dict:
    moved = [q["change_pct"] for q in quotes if q["change_pct"] is not None]
    return {
        "advancers": sum(1 for c in moved if c > 0),
        "decliners": sum(1 for c in moved if c < 0),
        "unchanged": sum(1 for c in moved if c == 0),
    }


def merge(nepse: dict, backup: Optional[dict]) -> dict:
    """Exchange values win; the backup only fills gaps, and only for the same session."""
    same = backup if backup and backup["session_date"] == nepse["session_date"] else None
    extra = {q["symbol"]: q for q in same["quotes"]} if same else {}
    quotes = []
    for quote in nepse["quotes"]:
        other = extra.get(quote["symbol"], {})
        quotes.append({key: value if value is not None else other.get(key) for key, value in quote.items()})
    # The exchange list leaves out some listings (promoter shares, debentures).
    listed = {q["symbol"] for q in quotes}
    quotes.extend(q for symbol, q in extra.items() if symbol not in listed)
    return {
        **nepse,
        "quotes": quotes,
        "breadth": _breadth(quotes),
        "sectors": same["sectors"] if same else [],
        "brokers": same["brokers"] if same else [],
    }


class LiveSource:
    """Same interface as the merolagani module, so MarketService can use either."""

    fetch_history = staticmethod(merolagani.fetch_history)
    fetch_company = staticmethod(merolagani.fetch_company)

    def __init__(self, base_url: str, backup=merolagani, http_get: Optional[Callable[[str], object]] = None):
        self.base_url = base_url.rstrip("/")
        self.backup = backup
        self._http_get = http_get or self._default_get

    def _default_get(self, path: str):
        response = httpx.get(f"{self.base_url}/{path}", timeout=TIMEOUT)
        response.raise_for_status()
        return response.json()

    def _optional(self, path: str, empty):
        try:
            return self._http_get(path)
        except Exception as exc:
            logger.warning("NepseAPI %s unavailable: %s", path, exc)
            return empty

    def _from_nepse(self) -> dict:
        status = self._http_get("IsNepseOpen")
        quotes = parse_quotes(self._http_get("PriceVolume"), self._optional("LiveMarket", []))
        if not quotes:
            raise ValueError("NepseAPI returned no securities")
        index, sub_indices = parse_indices(self._optional("NepseIndex", {}), self._optional("NepseSubIndices", {}))
        return {
            "source": "nepse",
            "session_date": str(status["asOf"])[:10],
            "market_open": str(status.get("isOpen", "")).upper() == "OPEN",
            "totals": parse_totals(self._optional("Summary", {})),
            "quotes": quotes,
            "index": index,
            "sub_indices": sub_indices,
        }

    def fetch_market_summary(self) -> dict:
        nepse = backup = None
        try:
            nepse = self._from_nepse()
        except Exception as exc:
            logger.warning("NepseAPI unavailable (%s); using the backup source", exc)
        try:
            backup = self.backup.fetch_market_summary()
        except Exception as exc:
            if nepse is None:
                raise
            logger.warning("Backup source unavailable: %s", exc)

        if nepse is None:
            return {**backup, "source": "merolagani", "market_open": None, "index": None, "sub_indices": []}
        merged = merge(nepse, backup)
        # Keep the backup's totals for anything the exchange summary did not return.
        if backup and backup["session_date"] == merged["session_date"]:
            merged["totals"] = {k: v if v is not None else backup["totals"].get(k) for k, v in merged["totals"].items()}
        return merged
