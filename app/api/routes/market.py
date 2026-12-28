"""Current market endpoints: overview, every security, index/price history, companies, screener."""

import json
import re

from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.deps import (
    get_data_version, get_market_service, get_response_cache, get_sector_repository, get_stock_repository,
)
from app.cache import ResponseCache, cached_json_response
from app.market.screener import build_rows, technicals
from app.market.service import MarketService
from app.repositories.sector_repository import SectorRepository
from app.repositories.stock_repository import StockRepository

router = APIRouter()

SYMBOL_PATTERN = re.compile(r"^[A-Z0-9/]{1,15}$")
UNAVAILABLE = "Market data is temporarily unavailable. Try again in a minute."

# Technicals only change with the price file, so they are computed once per version.
_technicals_memo: dict = {"version": None, "rows": {}}


def _symbol(raw: str, market: MarketService, stocks: StockRepository) -> str:
    """Only symbols we know about are forwarded to the upstream site."""
    symbol = raw.upper()
    known = SYMBOL_PATTERN.match(symbol) and (
        symbol == "NEPSE" or symbol in market.quote_symbols() or symbol in stocks.all_symbols
    )
    if not known:
        raise HTTPException(status_code=404, detail=f"Symbol '{symbol[:15]}' not found")
    return symbol


def _snapshot(market: MarketService) -> dict:
    snapshot = market.snapshot()
    if snapshot is None:
        raise HTTPException(status_code=503, detail=UNAVAILABLE)
    return snapshot


def _meta(snapshot: dict, market: MarketService) -> dict:
    return {
        "session_date": snapshot["value"]["session_date"],
        "fetched_at": snapshot["fetched_at"],
        "stale": snapshot["stale"],
        # The exchange knows about holidays; the clock is only the fallback.
        "market_open": market.market_open() if snapshot["value"].get("market_open") is None
        else snapshot["value"]["market_open"],
        "source": snapshot["value"].get("source", "merolagani"),
    }


def _json(payload: dict) -> bytes:
    return json.dumps(payload, separators=(",", ":"), allow_nan=False).encode()


def _respond(request: Request, cache: ResponseCache, key: str, payload: dict, max_age: int = 30):
    return cached_json_response(request, cache, key, lambda: _json(payload), ttl=max_age, max_age=max_age)


def _with_today(bars: list[dict], live: dict | None, session_date: str) -> list[dict]:
    """Daily history lags during the session; put the exchange's current index level on the end."""
    if not live:
        return bars
    today = {"t": session_date, "o": None, "h": live["high"], "l": live["low"], "c": live["value"], "v": None}
    return [bar for bar in bars if bar["t"] < session_date] + [today]


@router.get("/api/market/overview")
def market_overview(
    request: Request,
    market: MarketService = Depends(get_market_service),
    cache: ResponseCache = Depends(get_response_cache),
):
    """Index level, turnover, breadth, sector and broker activity for the latest session."""
    snapshot = _snapshot(market)
    data = snapshot["value"]
    index = market.history("NEPSE", 400)
    payload = {
        **_meta(snapshot, market),
        "totals": data["totals"],
        "breadth": data["breadth"],
        "sectors": data["sectors"],
        "brokers": data["brokers"][:15],
        "index": _with_today(index["value"] if index else [], data.get("index"), data["session_date"]),
        "sub_indices": data.get("sub_indices", []),
    }
    key = f"market-overview:{snapshot['fetched_at']}:{index['fetched_at'] if index else ''}:{snapshot['stale']}"
    return _respond(request, cache, key, payload)


@router.get("/api/market/quotes")
def market_quotes(
    request: Request,
    market: MarketService = Depends(get_market_service),
    sectors: SectorRepository = Depends(get_sector_repository),
    cache: ResponseCache = Depends(get_response_cache),
):
    """Every security that traded in the latest session."""
    snapshot = _snapshot(market)
    quotes = []
    for quote in snapshot["value"]["quotes"]:
        info = sectors.get(quote["symbol"])
        quotes.append({**quote, "sector": info.sector if info else None})
    payload = {**_meta(snapshot, market), "quotes": quotes}
    return _respond(request, cache, f"market-quotes:{snapshot['fetched_at']}:{snapshot['stale']}", payload)


@router.get("/api/market/history/{symbol:path}")
def market_history(
    request: Request,
    symbol: str,
    days: int = 365,
    market: MarketService = Depends(get_market_service),
    stocks: StockRepository = Depends(get_stock_repository),
    cache: ResponseCache = Depends(get_response_cache),
):
    """Daily bars for any listed security, or NEPSE for the index."""
    symbol = _symbol(symbol, market, stocks)
    days = max(7, min(days, 3650))
    history = market.history(symbol, days)
    if history is None:
        raise HTTPException(status_code=503, detail=UNAVAILABLE)
    payload = {"symbol": symbol, "fetched_at": history["fetched_at"], "stale": history["stale"], "bars": history["value"]}
    return _respond(request, cache, f"market-history:{symbol}:{days}:{history['fetched_at']}", payload, max_age=300)


@router.get("/api/companies/{symbol:path}")
def company(
    request: Request,
    symbol: str,
    market: MarketService = Depends(get_market_service),
    stocks: StockRepository = Depends(get_stock_repository),
    cache: ResponseCache = Depends(get_response_cache),
):
    """Latest quote and fundamentals for one company."""
    symbol = _symbol(symbol, market, stocks)
    snapshot = market.snapshot()
    quote = next((q for q in snapshot["value"]["quotes"] if q["symbol"] == symbol), None) if snapshot else None
    detail = market.company(symbol)
    facts = detail["value"] if detail else market.fundamentals().get(symbol)
    payload = {
        "symbol": symbol,
        "quote": quote,
        "session_date": snapshot["value"]["session_date"] if snapshot else None,
        "fundamentals": facts,
    }
    key = "company:{}:{}:{}".format(
        symbol, snapshot["fetched_at"] if snapshot else "", detail["fetched_at"] if detail else ""
    )
    return _respond(request, cache, key, payload, max_age=60)


@router.get("/api/screener")
def screener(
    request: Request,
    market: MarketService = Depends(get_market_service),
    stocks: StockRepository = Depends(get_stock_repository),
    sectors: SectorRepository = Depends(get_sector_repository),
    cache: ResponseCache = Depends(get_response_cache),
    version: str = Depends(get_data_version),
):
    """One row per traded security with price, fundamentals and technicals; filtered in the browser."""
    snapshot = _snapshot(market)
    if _technicals_memo["version"] != version:
        rows = {}
        for symbol in stocks.all_symbols:
            history = stocks.get_stock_data(symbol, days=260)
            if history is not None:
                rows[symbol] = technicals(history)
        _technicals_memo.update(version=version, rows=rows)

    fundamentals = market.fundamentals()
    payload = {
        **_meta(snapshot, market),
        "has_fundamentals": bool(fundamentals),
        "rows": build_rows(
            snapshot["value"]["quotes"], fundamentals, _technicals_memo["rows"], sectors, snapshot["value"]["session_date"]
        ),
    }
    key = f"screener:{version}:{snapshot['fetched_at']}:{len(fundamentals)}:{snapshot['stale']}"
    return _respond(request, cache, key, payload, max_age=60)
