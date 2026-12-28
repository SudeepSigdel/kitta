"""Data freshness, for uptime monitors: 503 when prices or signals have fallen behind."""

from fastapi import APIRouter, Depends, Response

from app.api.deps import get_market_service, get_stock_repository
from app.market.screener import is_current
from app.market.service import MarketService
from app.repositories.stock_repository import StockRepository
from app.trading.calendar import last_expected_trading_day

router = APIRouter()


@router.get("/api/status")
def status(
    response: Response,
    market: MarketService = Depends(get_market_service),
    stocks: StockRepository = Depends(get_stock_repository),
):
    """
    "Behind" means more than ten days, which rides out festival closures; the
    calendar doesn't know public holidays.
    """
    expected = last_expected_trading_day().isoformat()
    snapshot = market.snapshot()
    session = snapshot["value"]["session_date"] if snapshot else None
    signals = stocks.features_df["Date"].max().strftime("%Y-%m-%d") if stocks.is_ready() else None

    problems = []
    if snapshot is None or snapshot["stale"] or not is_current(session, expected):
        problems.append("market prices are not updating")
    if signals is None or not is_current(signals, expected):
        problems.append("signal data is behind")
    if problems:
        response.status_code = 503
    return {
        "healthy": not problems,
        "problems": problems,
        "expected_session": expected,
        "price_session": session,
        "price_source": snapshot["value"].get("source", "merolagani") if snapshot else None,
        "signal_session": signals,
    }
