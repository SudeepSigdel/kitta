"""
Keep every typical-range forecast, and score each once its 10 sessions have passed,
so real coverage can be shown rather than only the backtest's.

Forecasts: data/history/ranges/<as-of date>.csv (never rewritten).
Scores:    data/history/range_scores.csv (rebuilt from the forecasts each run).
"""

import sys
from pathlib import Path

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from app.price_range import RangeModel  # noqa: E402
from app.trading.price_quality import circuit_gap  # noqa: E402

FEATURES = PROJECT_ROOT / "data" / "processed" / "all_stocks_features.parquet"
HISTORY = PROJECT_ROOT / "data" / "history"


def log_forecasts(features: pd.DataFrame, model, directory: Path) -> int:
    """Forecast every stock that traded on the newest date. The first forecast for a date stands."""
    newest = features["Date"].max()
    target = directory / "ranges" / f"{newest:%Y-%m-%d}.csv"
    if target.exists():
        return 0
    rows = []
    for symbol, history in features.groupby("Symbol", sort=True):
        if history["Date"].iloc[-1] != newest:
            continue
        forecast = model.for_history(history)
        if forecast:
            rows.append({"symbol": symbol, **forecast})
    if rows:
        target.parent.mkdir(parents=True, exist_ok=True)
        pd.DataFrame(rows).to_csv(target, index=False)
    return len(rows)


def score_forecasts(features: pd.DataFrame, directory: Path) -> pd.DataFrame:
    """
    Compare returns, not prices: a later bonus adjustment rescales past prices but not
    the return. A window containing a move no trading day allows is left out.
    """
    logged = sorted((directory / "ranges").glob("*.csv"))
    if not logged:
        return pd.DataFrame()
    by_symbol = {s: g.reset_index(drop=True) for s, g in features.groupby("Symbol")}
    scores = []
    for forecast in pd.concat(map(pd.read_csv, logged)).itertuples():
        history = by_symbol.get(forecast.symbol)
        if history is None:
            continue
        start = history.index[history["Date"] == pd.Timestamp(forecast.as_of)]
        if start.empty or start[0] + forecast.days >= len(history):
            continue
        window = history.iloc[start[0]: start[0] + forecast.days + 1]
        daily = window["Close"].pct_change().iloc[1:].abs()
        if (daily > circuit_gap(window["Date"].iloc[1:]) + 0.005).any():
            continue
        actual = window["Close"].iloc[-1] / window["Close"].iloc[0] - 1
        low, high = forecast.low / forecast.close - 1, forecast.high / forecast.close - 1
        scores.append({"symbol": forecast.symbol, "as_of": forecast.as_of, "return": actual,
                       "low": low, "high": high, "inside": low <= actual <= high})
    table = pd.DataFrame(scores)
    if not table.empty:
        table.to_csv(directory / "range_scores.csv", index=False)
    return table


def main() -> None:
    features = pd.read_parquet(FEATURES)
    features["Date"] = pd.to_datetime(features["Date"])
    features = features.sort_values(["Symbol", "Date"]).reset_index(drop=True)
    print(f"range forecasts logged: {log_forecasts(features, RangeModel(), HISTORY)}")
    scores = score_forecasts(features, HISTORY)
    if not scores.empty:
        print(f"ranges scored: {len(scores)}, inside: {scores['inside'].mean():.1%} (target 80%)")


if __name__ == "__main__":
    main()
