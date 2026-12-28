"""
Screener rows: current quote + fundamentals + technicals from the price history.

Technicals come from the pipeline's end-of-day file, so each row carries the
date they were computed on.
"""

from datetime import date, timedelta
from typing import Optional

import pandas as pd

# Trading sessions, not calendar days.
RETURN_WINDOWS = {"return_1w": 5, "return_1m": 21, "return_3m": 63, "return_1y": 230}


def _clean(value) -> Optional[float]:
    if value is None or pd.isna(value):
        return None
    return round(float(value), 4)


def technicals(history: pd.DataFrame) -> dict:
    """Momentum and trend measures for one symbol's history (oldest first)."""
    close = history["Close"]
    last = history.iloc[-1]
    price = close.iloc[-1]

    row = {
        "technical_date": last["Date"].strftime("%Y-%m-%d"),
        "rsi": _clean(last.get("RSI_14")),
    }
    for name, sessions in RETURN_WINDOWS.items():
        past = close.iloc[-sessions - 1] if len(close) > sessions else None
        row[name] = _clean((price / past - 1) * 100) if past else None

    for name, window in (("vs_sma20", 20), ("vs_sma50", 50), ("vs_sma200", 200)):
        mean = close.iloc[-window:].mean() if len(close) >= window else None
        row[name] = _clean((price / mean - 1) * 100) if mean else None

    average_volume = history["Volume"].iloc[-21:-1].mean() if len(history) > 20 else None
    row["volume_ratio"] = _clean(history["Volume"].iloc[-1] / average_volume) if average_volume else None
    return row


# Older than this and a momentum figure would describe a different market.
MAX_TECHNICAL_AGE = timedelta(days=10)


def is_current(technical_date: str, session_date: str) -> bool:
    return date.fromisoformat(session_date) - date.fromisoformat(technical_date) <= MAX_TECHNICAL_AGE


def build_rows(
    quotes: list[dict], fundamentals: dict[str, dict], technical_rows: dict[str, dict], sectors, session_date: str
) -> list[dict]:
    rows = []
    for quote in quotes:
        symbol = quote["symbol"]
        technical = technical_rows.get(symbol, {})
        if technical and not is_current(technical["technical_date"], session_date):
            technical = {}
        facts = fundamentals.get(symbol, {})
        info = sectors.get(symbol)
        price, eps, book = quote["price"], facts.get("eps"), facts.get("book_value")
        high, low, shares = facts.get("week52_high"), facts.get("week52_low"), facts.get("shares_outstanding")
        rows.append(
            {
                **quote,
                "sector": (info.sector if info else None) or facts.get("sector") or None,
                "eps": eps,
                # Recomputed from the current price so ratios move with the market.
                "pe": _clean(price / eps) if eps and eps > 0 else None,
                "book_value": book,
                "pbv": _clean(price / book) if book and book > 0 else None,
                "dividend_pct": facts.get("dividend_pct"),
                "market_cap": _clean(price * shares) if shares else None,
                "week52_high": high,
                "week52_low": low,
                # 0 = at the 52-week low, 100 = at the high.
                "week52_position": _clean(min(max((price - low) / (high - low), 0), 1) * 100)
                if high and low and high > low
                else None,
                **technical,
            }
        )
    return rows
