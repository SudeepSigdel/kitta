"""
Merolagani client: the three public endpoints behind its own website.

Parsing is kept separate from fetching so it can be tested on saved payloads.
"""

import html
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

import httpx

BASE_URL = "https://merolagani.com"
HEADERS = {"User-Agent": "Mozilla/5.0", "Referer": f"{BASE_URL}/"}
TIMEOUT = 25.0


def _num(value) -> Optional[float]:
    if value is None:
        return None
    try:
        number = float(str(value).replace(",", "").replace("%", "").strip())
    except ValueError:
        return None
    return number if number == number else None


def _get(path: str, params: dict) -> httpx.Response:
    response = httpx.get(f"{BASE_URL}/{path}", params=params, headers=HEADERS, timeout=TIMEOUT, follow_redirects=True)
    response.raise_for_status()
    return response


# ─── Market summary ─────────────────────────────────────────


def parse_market_summary(payload: dict) -> dict:
    """Turn Merolagani's compact market_summary into overview + one row per security."""
    if not isinstance(payload, dict) or payload.get("mt") != "ok":
        raise ValueError("unexpected market summary payload")

    changes = {row["s"]: _num(row.get("c")) for row in payload.get("stock", {}).get("detail", [])}
    quotes = []
    for row in payload.get("turnover", {}).get("detail", []):
        symbol, price = str(row.get("s", "")).upper(), _num(row.get("lp"))
        if not symbol or not price:
            continue
        change_pct = _num(row.get("pc"))
        quotes.append(
            {
                "symbol": symbol,
                "price": price,
                "change": changes.get(row.get("s")),
                "change_pct": change_pct,
                "open": _num(row.get("op")),
                "high": _num(row.get("h")),
                "low": _num(row.get("l")),
                "volume": _num(row.get("q")),
                "turnover": _num(row.get("t")),
            }
        )
    if not quotes:
        raise ValueError("market summary has no securities")

    overall = payload.get("overall", {})
    session = str(overall.get("d", ""))[:10].replace("/", "-")
    moved = [q["change_pct"] for q in quotes if q["change_pct"] is not None]
    return {
        "session_date": session,
        "totals": {
            "turnover": _num(overall.get("t")),
            "volume": _num(overall.get("q")),
            "transactions": _num(overall.get("tn")),
            "securities_traded": _num(overall.get("st")),
            # Zero while trading is on; a market is never worth nothing.
            "market_cap": _num(overall.get("mc")) or None,
            "float_market_cap": _num(overall.get("fc")) or None,
        },
        "breadth": {
            "advancers": sum(1 for c in moved if c > 0),
            "decliners": sum(1 for c in moved if c < 0),
            "unchanged": sum(1 for c in moved if c == 0),
        },
        "sectors": sorted(
            (
                {"sector": row.get("s"), "turnover": _num(row.get("t")), "volume": _num(row.get("q"))}
                for row in payload.get("sector", {}).get("detail", [])
            ),
            key=lambda row: row["turnover"] or 0,
            reverse=True,
        ),
        "brokers": sorted(
            (
                {
                    "broker": row.get("b"),
                    "name": row.get("n"),
                    "bought": _num(row.get("p")),
                    "sold": _num(row.get("s")),
                    "total": _num(row.get("t")),
                }
                for row in payload.get("broker", {}).get("detail", [])
            ),
            key=lambda row: row["total"] or 0,
            reverse=True,
        ),
        "quotes": quotes,
    }


def fetch_market_summary() -> dict:
    response = _get("handlers/webrequesthandler.ashx", {"type": "market_summary"})
    return parse_market_summary(response.json())


# ─── Price history (stocks and indices) ─────────────────────


def parse_history(payload: dict) -> list[dict]:
    """Daily bars, oldest first. A bar's UTC calendar date is its session date."""
    if not isinstance(payload, dict) or payload.get("s") != "ok":
        return []
    bars = {}
    for t, o, h, low, c, v in zip(*(payload.get(key, []) for key in "tohlcv")):
        day = datetime.fromtimestamp(t, tz=timezone.utc).date().isoformat()
        if _num(c):
            bars[day] = {"t": day, "o": _num(o), "h": _num(h), "l": _num(low), "c": _num(c), "v": _num(v)}
    return [bars[day] for day in sorted(bars)]


def _chart(symbol: str, resolution: str, days: int, adjusted: bool) -> dict:
    end = datetime.now(timezone.utc) + timedelta(days=1)
    response = _get(
        "handlers/TechnicalChartHandler.ashx",
        {
            "type": "get_advanced_chart",
            "symbol": symbol,
            "resolution": resolution,
            "rangeStartDate": int((end - timedelta(days=days)).timestamp()),
            "rangeEndDate": int(end.timestamp()),
            "from": "",
            "isAdjust": int(adjusted),
            "currencyCode": "NPR",
        },
    )
    return response.json() if response.text.strip() else {}


def fetch_history(symbol: str, days: int, adjusted: bool = True) -> list[dict]:
    return parse_history(_chart(symbol, "1D", days, adjusted))


def parse_minutes(payload: dict) -> list[tuple]:
    """(timestamp, o, h, l, c, v) per traded minute. These timestamps are true UTC."""
    if not isinstance(payload, dict) or payload.get("s") != "ok":
        return []
    bars = {}
    for t, o, h, low, c, v in zip(*(payload.get(key, []) for key in "tohlcv")):
        if _num(c):
            moment = datetime.fromtimestamp(t, tz=timezone.utc).replace(second=0, microsecond=0)
            bars[moment] = (moment, _num(o), _num(h), _num(low), _num(c), _num(v) or 0)
    return [bars[moment] for moment in sorted(bars)]


def fetch_minutes(symbol: str, days: int) -> list[tuple]:
    return parse_minutes(_chart(symbol, "1", days, True))


# ─── Company fundamentals ───────────────────────────────────


def _text(fragment: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def parse_company(page: str) -> dict:
    """Read the fundamentals table on a CompanyDetail page. Missing fields are None."""
    start = page.find('id="accordion"')
    if start < 0:
        raise ValueError("company page has no fundamentals table")
    end = page.find("</table>", start)
    section = page[start : end if end > 0 else len(page)]

    fields = {}
    for row in re.findall(r"<tr.*?</tr>", section, re.S):
        cells = [_text(cell) for cell in re.findall(r"<t[hd][^>]*>.*?</t[hd]>", row, re.S)]
        # The first matching row wins: history sub-tables repeat some labels.
        if len(cells) >= 2 and cells[0] not in fields:
            fields[cells[0]] = cells[1]

    def value(label: str) -> Optional[float]:
        found = re.match(r"-?[\d,]+(?:\.\d+)?", fields.get(label, ""))
        return _num(found.group(0)) if found else None

    def period(label: str) -> Optional[str]:
        found = re.search(r"\(FY:\s*([^)]*)\)", fields.get(label, ""))
        return found.group(1).strip() if found else None

    high = low = None
    band = re.match(r"([\d,.]+)\s*-\s*([\d,.]+)", fields.get("52 Weeks High - Low", ""))
    if band:
        high, low = _num(band.group(1)), _num(band.group(2))

    # The bonus row sits after the dividend history's own table, outside `section`.
    bonus = re.search(r">\s*% Bonus\s*(?:</a>)?\s*</th>\s*<td[^>]*>(.*?)</td>", page, re.S)
    bonus_text = _text(bonus.group(1)) if bonus else ""
    bonus_pct = re.match(r"([\d.]+)", bonus_text)
    bonus_year = re.search(r"\(FY:\s*([^)]*)\)", bonus_text)

    if not fields.get("Sector"):
        raise ValueError("company page is missing its sector")

    dividends = [
        {"fiscal_year": year.strip(), "percent": _num(percent)}
        for percent, year in re.findall(r"([\d.]+)%\s*</td>\s*<td[^>]*>\s*\(FY:\s*([^)]+)\)", section, re.S)
    ]
    return {
        "sector": fields.get("Sector"),
        "shares_outstanding": value("Shares Outstanding"),
        "week52_high": high,
        "week52_low": low,
        "avg_120d": value("120 Day Average"),
        "avg_180d": value("180 Day Average"),
        "year_yield_pct": value("1 Year Yield"),
        "eps": value("EPS"),
        "eps_period": period("EPS"),
        "pe": value("P/E Ratio"),
        "book_value": value("Book Value"),
        "pbv": value("PBV"),
        "dividend_pct": value("% Dividend"),
        "dividend_period": period("% Dividend"),
        "dividends": dividends[:30],  # cash dividends only
        "bonus_pct": _num(bonus_pct.group(1)) if bonus_pct else None,
        "bonus_period": bonus_year.group(1).strip() if bonus_year else None,
    }


def fetch_company(symbol: str) -> dict:
    response = _get("CompanyDetail.aspx", {"symbol": symbol})
    return parse_company(response.text)
