"""Candles for the chart workspace, from the history database when there is one."""

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.api.deps import get_market_service
from app.market.history_db import INTRADAY, TIMEFRAMES, epoch_ms
from app.market.service import MarketService

router = APIRouter()


def bucket_daily(bars: list[dict], timeframe: str) -> list[list]:
    """Daily bars as [ms, o, h, l, c, v] rows, grouped into weeks or months if asked."""
    rows: dict[date, list] = {}
    for bar in bars:
        day = date.fromisoformat(bar["t"])
        if timeframe == "1W":
            day -= timedelta(days=day.weekday())
        elif timeframe == "1M":
            day = day.replace(day=1)
        o, h, low = (bar[k] if bar[k] is not None else bar["c"] for k in ("o", "h", "l"))
        row = rows.get(day)
        if row is None:
            rows[day] = [epoch_ms(day), o, h, low, bar["c"], bar["v"] or 0]
        else:
            row[2], row[3], row[4] = max(row[2], h), min(row[3], low), bar["c"]
            row[5] += bar["v"] or 0
    return list(rows.values())


@router.get("/api/chart/{symbol:path}")
def chart(
    request: Request,
    symbol: str,
    tf: str = "1D",
    limit: int = Query(1500, ge=2, le=10000),
    before: int | None = None,
    adjusted: bool = True,
    market: MarketService = Depends(get_market_service),
):
    symbol = symbol.upper()
    if tf not in TIMEFRAMES or not symbol.replace("/", "").isalnum() or len(symbol) > 15:
        raise HTTPException(status_code=422, detail="Unknown symbol or timeframe")

    db = request.app.state.history_db
    if db is not None:
        bars = db.bars(symbol, tf, limit, before, adjusted)
        # An empty older page means the start of history, not a missing symbol.
        if bars or before:
            return {"symbol": symbol, "timeframe": tf, "bars": bars, "source": "history"}

    if tf in INTRADAY:
        return {"symbol": symbol, "timeframe": tf, "bars": [], "source": "unavailable"}
    entry = market.history(symbol, 3650)
    if entry is None:
        raise HTTPException(status_code=404, detail="No price history for that symbol")
    rows = bucket_daily(entry["value"], tf)
    if before:
        rows = [row for row in rows if row[0] < before]
    return {"symbol": symbol, "timeframe": tf, "bars": rows[-limit:], "source": "daily"}
