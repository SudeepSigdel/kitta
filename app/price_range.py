"""
Typical 10-day price range: how widely a price is likely to move, not which way.

Tested in docs/range-test-plan.md before shipping. Trained by
experiments/train_range.py; the same functions compute its inputs here.
"""

import json
from pathlib import Path
from typing import Optional

import numpy as np
import pandas as pd
from xgboost import XGBRegressor

from app.trading.price_quality import circuit_gap

SIMPLE = ["last 20 days", "EWMA 0.94", "last 250 days"]
FLOOR = 0.002  # a daily volatility below this is a stock that did not trade


def volatilities(full: pd.DataFrame) -> pd.DataFrame:
    """Each simple method's volatility from returns up to each day. Sorted by Symbol, Date."""
    daily = full.groupby("Symbol")["Close"].pct_change()
    # An adjustment or bad print is not volatility.
    daily = daily.where(daily.abs() <= circuit_gap(full["Date"]) + 0.005)
    grouped = daily.groupby(full["Symbol"])
    out = full[["Date", "Symbol"]].copy()
    out[SIMPLE[0]] = grouped.transform(lambda s: s.rolling(20, min_periods=15).std())
    out[SIMPLE[1]] = grouped.transform(lambda s: np.sqrt((s ** 2).ewm(alpha=0.06, min_periods=15).mean()))
    out[SIMPLE[2]] = grouped.transform(lambda s: s.rolling(250, min_periods=60).std())
    out[SIMPLE] = out[SIMPLE].clip(lower=FLOOR)
    return out


# Kept with the code: a server's data/ folder is its own and would hide a file committed there.
MODEL_DIR = Path(__file__).parent / "range_model"


class RangeModel:
    def __init__(self, directory: Path = MODEL_DIR):
        self.meta = json.loads((directory / "range_meta.json").read_text())
        self.model = XGBRegressor()
        self.model.load_model(directory / "range_model.json")

    def for_history(self, history: pd.DataFrame) -> Optional[dict]:
        """history: one symbol's feature rows, oldest first. None when it cannot be computed."""
        history = history.tail(400).reset_index(drop=True)
        if history.empty:
            return None
        row = history.assign(**volatilities(history)[SIMPLE]).iloc[[-1]]
        inputs = row.reindex(columns=self.meta["inputs"]).astype(float)
        if not np.isfinite(inputs.to_numpy()).all():
            return None
        size = float(np.exp(self.model.predict(inputs)[0]))
        low, high = (size * m for m in self.meta["multipliers"])
        close = float(row["Close"].iloc[0])
        return {
            "as_of": pd.Timestamp(row["Date"].iloc[0]).strftime("%Y-%m-%d"),
            "days": 10,
            "close": close,
            "low": round(close * (1 + low), 1),
            "high": round(close * (1 + high), 1),
        }
