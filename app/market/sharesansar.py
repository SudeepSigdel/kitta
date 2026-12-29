"""
Dividends, book closures, right shares and headlines for one company, from ShareSansar.

Only facts, headline text and a link back are kept; article bodies are never copied.
The site shows these tables with background requests that need its session cookie
and page token, so a client reads the company page first.
"""

import html
import re
import time
from datetime import date
from typing import Optional

import httpx

BASE_URL = "https://www.sharesansar.com"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; KittaBot/1.0; non-commercial)"}
TIMEOUT = 30.0
HEADLINES = 8


def _date(value) -> Optional[str]:
    """First ISO date in a cell such as '2026-09-30 [Closed]'."""
    found = re.search(r"\d{4}-\d{2}-\d{2}", str(value or ""))
    if not found:
        return None
    try:
        return date.fromisoformat(found.group(0)).isoformat()
    except ValueError:
        return None


def _number(value) -> Optional[float]:
    try:
        return float(str(value).replace(",", "").strip())
    except (TypeError, ValueError):
        return None


def _text(value) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", str(value or "")))).strip()


def _link(kind: str, slug) -> Optional[str]:
    slug = str(slug or "")
    return f"{BASE_URL}/{kind}/{slug}" if re.fullmatch(r"[A-Za-z0-9_-]+", slug) else None


def parse_headlines(rows: list, kind: str) -> list[dict]:
    items = []
    for row in rows:
        title, url, day = _text(row.get("title")), _link(kind, row.get("slug")), _date(row.get("published_date"))
        if title and url and day:
            items.append({"date": day, "title": title, "url": url})
    return sorted(items, key=lambda item: item["date"], reverse=True)[:HEADLINES]


def parse_dividends(rows: list) -> list[dict]:
    return [
        {
            "fiscal_year": _text(row.get("year")),
            "bonus_pct": _number(row.get("bonus_share")),
            "cash_pct": _number(row.get("cash_dividend")),
            "announced": _date(row.get("announcement_date")),
            "book_close": _date(row.get("bookclose_date")),
        }
        for row in rows
    ]


def parse_agms(rows: list) -> list[dict]:
    return [
        {
            "name": _text(row.get("agm")),
            "venue": _text(row.get("venue_time")),
            "meeting_date": _date(row.get("meeting_date")),
            "book_close": _date(row.get("bookclose_date")),
        }
        for row in rows
    ]


def parse_rights(rows: list) -> list[dict]:
    items = []
    for row in rows:
        url = str(row.get("announcement_link") or "")
        items.append(
            {
                "ratio": _text(row.get("ratio_value")),
                "units": _number(row.get("total_units")),
                "price": _number(row.get("issue_price")),
                "book_close": _date(row.get("final_date")),
                "opens": _date(row.get("opening_date")),
                "closes": _date(row.get("closing_date")),
                "url": url if url.startswith(f"{BASE_URL}/announcementdetail/") else None,
            }
        )
    return items


def parse_ipos(rows: list) -> list[dict]:
    items = []
    for row in rows:
        company = row.get("company") or {}
        url = str(row.get("announcement_link") or "")
        opens, closes = _date(row.get("opening_date")), _date(row.get("closing_date"))
        symbol, name = _text(company.get("symbol")), _text(company.get("companyname"))
        if name and closes:
            items.append(
                {
                    "symbol": symbol, "name": name, "units": _number(row.get("total_units")),
                    "price": _number(row.get("issue_price")), "opens": opens, "closes": closes,
                    "url": url if url.startswith(f"{BASE_URL}/announcementdetail/") else None,
                }
            )
    return items


def parse_funds(rows: list) -> list[dict]:
    items = []
    for row in rows:
        symbol, weekly, monthly = _text(row.get("symbol")), _number(row.get("weekly_nav_price")), _number(row.get("monthly_nav_price"))
        weekly_date = _date(row.get("weekly_date"))
        if symbol and (weekly or monthly):
            items.append(
                {
                    "symbol": symbol, "name": _text(row.get("companyname")), "weekly_nav": weekly,
                    "weekly_date": weekly_date, "monthly_nav": monthly, "monthly_period": _text(row.get("monthly_date")) or None,
                    "close": _number(row.get("close")), "matures": _date(row.get("maturity_date")),
                }
            )
    return items


# name in our files -> (path on the site, rows asked for, parser)
SECTIONS = {
    "dividends": ("company-dividend", 30, parse_dividends),
    "agms": ("company-agm", 10, parse_agms),
    "rights": ("company-rightshare", 10, parse_rights),
    "announcements": ("company-announcements", HEADLINES, lambda rows: parse_headlines(rows, "announcementdetail")),
    "news": ("company-news", HEADLINES, lambda rows: parse_headlines(rows, "newsdetail")),
}


class Client:
    def __init__(self, delay: float = 1.0, http: Optional[httpx.Client] = None):
        self.delay = delay
        self.http = http or httpx.Client(headers=HEADERS, timeout=TIMEOUT, follow_redirects=True)

    def _wait(self) -> None:
        if self.delay:
            time.sleep(self.delay)

    def ipos(self) -> list[dict]:
        """The latest public issues, newest first."""
        self._wait()
        response = self.http.get(
            f"{BASE_URL}/existing-issues",
            params={"type": 1, "draw": 1, "start": 0, "length": 40},
            headers={"X-Requested-With": "XMLHttpRequest"},
        )
        response.raise_for_status()
        return parse_ipos(response.json()["data"])

    def funds(self) -> list[dict]:
        """Net asset values of the listed mutual funds."""
        rows, total = [], 1
        # The site answers a request for more than this with an empty table.
        page = 50
        for start in range(0, 500, page):
            if start >= total:
                break
            self._wait()
            response = self.http.get(
                f"{BASE_URL}/mutual-fund-navs",
                params={"type": -1, "draw": 1, "start": start, "length": page},
                headers={"X-Requested-With": "XMLHttpRequest"},
            )
            response.raise_for_status()
            body = response.json()
            total = body.get("recordsTotal") or 0
            rows.extend(body["data"])
        return parse_funds(rows)

    def company(self, symbol: str) -> Optional[dict]:
        """
        Every section that could be read, or None when the site has no page for the symbol.
        A section that fails is left out, so the caller keeps what it had.
        """
        self._wait()
        page = self.http.get(f"{BASE_URL}/company/{symbol.lower()}")
        if page.status_code == 404:
            return None
        page.raise_for_status()
        token = re.search(r'name="_token" content="([^"]+)"', page.text)
        company_id = re.search(r'id="companyid"[^>]*>\s*(\d+)', page.text)
        if not token or not company_id:
            raise ValueError("company page has no id or token")
        headers = {"X-CSRF-Token": token.group(1), "X-Requested-With": "XMLHttpRequest"}

        sections = {}
        for name, (path, length, parse) in SECTIONS.items():
            self._wait()
            try:
                response = self.http.post(
                    f"{BASE_URL}/{path}",
                    data={"company": company_id.group(1), "draw": 1, "start": 0, "length": length},
                    headers=headers,
                )
                response.raise_for_status()
                sections[name] = parse(response.json()["data"])
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                continue
        return sections
