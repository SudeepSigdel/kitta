import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from app.api.routes.price_range import get_range_model
from app.config import settings
from app.price_range import RangeModel, volatilities


def history(rows=300, step=0.01):
    close = 500 * np.cumprod(1 + step * np.where(np.arange(rows) % 2, 1, -1))
    model = RangeModel(settings.model_dir)
    frame = pd.DataFrame({name: 0.0 for name in model.meta["inputs"]}, index=range(rows))
    frame["Close"], frame["Symbol"] = close, "AAA"
    frame["Date"] = pd.bdate_range("2025-01-01", periods=rows)
    return model, frame


def test_range_surrounds_the_last_close_and_names_its_date():
    model, frame = history()
    result = model.for_history(frame)
    assert result["low"] < result["close"] < result["high"]
    assert result["as_of"] == frame["Date"].iloc[-1].strftime("%Y-%m-%d")


def test_too_little_history_gives_nothing():
    model, frame = history(rows=10)
    assert model.for_history(frame) is None


def test_an_adjustment_is_not_counted_as_volatility():
    _, frame = history()
    calm = volatilities(frame)["last 20 days"].iloc[-1]
    halved = frame.copy()
    halved.loc[halved.index >= 290, "Close"] /= 2
    assert volatilities(halved)["last 20 days"].iloc[-1] < calm * 1.2


def test_a_missing_model_hides_the_range_instead_of_failing():
    from app.main import app

    app.dependency_overrides[get_range_model] = lambda: None
    try:
        with TestClient(app) as client:
            assert client.get("/api/range/NABIL").status_code == 404
    finally:
        app.dependency_overrides.pop(get_range_model)
