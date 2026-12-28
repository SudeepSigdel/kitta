"""Typical 10-day price range for a covered stock."""

from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_stock_repository
from app.logging_config import get_logger
from app.price_range import RangeModel
from app.repositories.stock_repository import StockRepository

router = APIRouter()
logger = get_logger(__name__)


@lru_cache(maxsize=1)
def get_range_model() -> RangeModel | None:
    from app.config import settings

    try:
        return RangeModel(settings.model_dir)
    except Exception as e:  # a missing or unreadable model only hides the panel
        logger.error("Range model not loaded: %s", e)
        return None


@router.get("/api/range/{symbol:path}")
def price_range(
    symbol: str,
    stocks: StockRepository = Depends(get_stock_repository),
    model: RangeModel | None = Depends(get_range_model),
):
    history = stocks.get_stock_data(symbol.upper(), days=400) if model and stocks.is_ready() else None
    result = model.for_history(history) if history is not None else None
    if result is None:
        raise HTTPException(status_code=404, detail="No typical range for this security")
    return {"symbol": symbol.upper(), **result}
