"""
Does any model pick stocks better than a one-line rule, after costs?

Reads the processed feature table and writes nothing but its own results.
Each test year is predicted by a model trained only on earlier years, with the
last 30 days before the test year left out so that no training label overlaps it.

Judged on three things, not on pooled AUC alone:
  day_auc  ranking skill within a single day (pooled AUC also rewards guessing
           whether the whole market rose, which a stock picker cannot use)
  excess   mean 10-day return of the daily top tenth minus the average stock
  net      excess minus the cost of replacing the names that changed since the last
           rebalance, averaged over all ten possible rebalance schedules

Every figure is relative to the average stock on the same days. "After costs"
does not mean money made: the average stock itself may have fallen.

Years up to 2023 are for choosing; 2024 onwards is read once, to confirm.

Run: python experiments/honest_baseline.py [stress]
"""

from pathlib import Path

import sys

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from app.trading.price_quality import circuit_gap  # noqa: E402
HORIZON = 10
ROUND_TRIP_COST = 0.01  # commission, SEBON fee and DP charge, both sides
SELECT_UNTIL = 2023
FIRST_TEST_YEAR = 2018
TOP_SHARE = 0.10
# A move beyond the daily circuit (10%, 15% from 20 April 2026) is an adjustment, a new listing or bad data.

FEATURES = [
    "RSI_dist_50", "MACD_hist", "MACD_hist_slope_3", "EMA_cross", "Price_vs_SMA20",
    "BB_width", "ATR_ratio", "Vol_10d", "Volume_ratio", "Volume_spike", "OBV_slope_norm",
    "Ret_1d", "Ret_3d", "Ret_5d", "Ret_10d", "Ret_momentum", "In_uptrend",
    "RSI_oversold", "RSI_overbought", "HL_range_pct", "Gap_pct",
]

# name -> (column, sign): higher score means "buy more"
RULES = {
    "rule: 5-day reversal": ("Ret_5d", -1),
    "rule: 10-day momentum": ("Ret_10d", 1),
    "rule: calmest stocks": ("Vol_10d", -1),
    "rule: volume surge": ("Volume_ratio", 1),
}


def load() -> pd.DataFrame:
    df = pd.read_parquet(ROOT / "data" / "processed" / "all_stocks_features.parquet")
    df["Date"] = pd.to_datetime(df["Date"])
    df = df.sort_values(["Symbol", "Date"]).reset_index(drop=True)

    # A window containing an impossible daily move measures an accounting event,
    # not something a holder gained or lost. "clean" screens days t+1..t+10 (bought
    # at t); "clean_late" screens t+2..t+11 (bought at t+1).
    daily = df.groupby("Symbol")["Close"].pct_change()
    broken = (daily.abs() > circuit_gap(df["Date"]) + 0.005).astype(float)
    for column, first_day in (("clean_outcome", 1), ("clean_late", 2)):
        ahead = broken.groupby(df["Symbol"]).transform(
            lambda s: s[::-1].rolling(HORIZON, min_periods=1).max()[::-1].shift(-first_day)
        )
        df[column] = ahead.fillna(0) == 0

    close = df.groupby("Symbol")["Close"]
    # Signal after today's close, buy at tomorrow's: the first price anyone can get.
    df["late"] = close.shift(-(HORIZON + 1)) / close.shift(-1) - 1
    # A stock locked at the upper circuit has no sellers to buy from.
    df["locked"] = close.shift(-1) / df["Close"] - 1 > circuit_gap(df["Date"].shift(-1).fillna(df["Date"])) - 0.01

    df = df.dropna(subset=FEATURES + ["Fwd_ret_10d"])
    df = df[np.isfinite(df[FEATURES]).all(axis=1)]
    # The day's average is taken over usable rows only, so adjustments cannot skew it.
    day_mean = df["Fwd_ret_10d"].where(df["clean_outcome"]).groupby(df["Date"]).transform("mean")
    df["excess"] = df["Fwd_ret_10d"] - day_mean
    ranked = df.groupby("Date")[FEATURES].rank(pct=True)
    df[[f"{c}_rank" for c in FEATURES]] = ranked.to_numpy()
    df["excess_rank"] = df["excess"].where(df["clean_outcome"]).groupby(df["Date"]).rank(pct=True)
    return df


def models():
    """name -> (features, target column, factory). Targets above/below are classes or a rank."""
    ranks = [f"{c}_rank" for c in FEATURES]
    xgb = dict(n_estimators=300, max_depth=4, learning_rate=0.05, subsample=0.8,
               colsample_bytree=0.8, min_child_weight=10, reg_alpha=0.1, random_state=42, n_jobs=-1)
    return {
        "current: XGBoost, up >1%": (FEATURES, "up", lambda: XGBClassifier(**xgb)),
        "current: random forest, up >1%": (FEATURES, "up", lambda: RandomForestClassifier(
            n_estimators=200, max_depth=8, min_samples_leaf=50, n_jobs=-1, random_state=42)),
        "logistic, beats the day": (ranks, "beat", lambda: make_pipeline(
            StandardScaler(), LogisticRegression(max_iter=1000, C=0.1))),
        "XGBoost, beats the day": (ranks, "beat", lambda: XGBClassifier(**xgb)),
        "boosted rank of return": (ranks, "rank", lambda: HistGradientBoostingRegressor(
            max_depth=3, learning_rate=0.03, max_iter=200, min_samples_leaf=200, random_state=42)),
    }


def out_of_sample_scores(df: pd.DataFrame) -> pd.DataFrame:
    target = {"up": (df["Fwd_ret_10d"] > ROUND_TRIP_COST).astype(int),
              "beat": (df["excess"] > 0).astype(int),
              "rank": df["excess_rank"]}
    out = []
    for year in range(FIRST_TEST_YEAR, df["Date"].dt.year.max() + 1):
        train_mask = (df["Date"] < pd.Timestamp(year - 1, 12, 1)) & df["clean_outcome"]
        test_mask = df["Date"].dt.year == year
        train, test = df[train_mask], df[test_mask]
        scored = test[["Date", "Symbol", "Fwd_ret_10d", "excess", "clean_outcome", "clean_late", "late", "locked"]].copy()
        for name, (column, sign) in RULES.items():
            scored[name] = sign * test[column]
        for name, (features, kind, factory) in models().items():
            model = factory()
            model.fit(train[features], target[kind][train_mask])
            scored[name] = (model.predict(test[features]) if kind == "rank"
                            else model.predict_proba(test[features])[:, 1])
        out.append(scored)
        print(f"  {year}: trained on {len(train):,} rows, scored {len(test):,}", flush=True)
    return pd.concat(out, ignore_index=True)


def block_interval(series: pd.Series, block: int | None = None, draws: int = 2000):
    """95% interval for a daily series, resampling runs of days since outcomes overlap."""
    block = block or 3 * HORIZON  # read now: the horizon test changes it
    values = series.to_numpy()
    rng = np.random.default_rng(0)
    starts = rng.integers(0, len(values) - block, size=(draws, len(values) // block))
    sums = np.cumsum(np.insert(values, 0, 0))
    means = (sums[starts + block] - sums[starts]).sum(axis=1) / (starts.shape[1] * block)
    return np.quantile(means, [0.025, 0.975])


def evaluate(scored: pd.DataFrame, name: str) -> dict:
    s = scored[["Date", "Symbol", "Fwd_ret_10d", "excess", name]].copy()
    s["pct"] = s.groupby("Date")[name].rank(pct=True, method="first")
    top = s[s["pct"] > 1 - TOP_SHARE]
    daily_excess = top.groupby("Date")["excess"].mean()

    beat = (s["excess"] > 0).astype(int)
    day_auc = pd.Series({date: roc_auc_score(beat.loc[g.index], g[name]) for date, g in s.groupby("Date")
                         if beat.loc[g.index].nunique() == 2}).sort_index()

    # Each date is compared with the holdings HORIZON trading days before it, so the
    # series covers every rebalance schedule at once.
    picks = top.groupby("Date")["Symbol"].agg(set).sort_index()
    previous = picks.shift(HORIZON)
    turnover = pd.Series(
        [1.0 if not isinstance(old, set) else len(new - old) / len(new) for new, old in zip(picks, previous)],
        index=picks.index,
    )
    net = daily_excess - turnover * ROUND_TRIP_COST
    schedules = [net.iloc[offset::HORIZON].mean() * 100 for offset in range(HORIZON)]

    low, high = block_interval(daily_excess)
    auc_low, auc_high = block_interval(day_auc)
    net_low, net_high = block_interval(net)
    years = daily_excess.groupby(daily_excess.index.year).mean()
    return {
        "name": name,
        "day_auc": float(day_auc.mean()),
        "auc_low": float(auc_low),
        "auc_high": float(auc_high),
        "pooled_auc": float(roc_auc_score((s["Fwd_ret_10d"] > ROUND_TRIP_COST), s[name])),
        "excess_pct": float(daily_excess.mean() * 100),
        "excess_low": float(low * 100),
        "excess_high": float(high * 100),
        "net_pct": float(net.mean() * 100),
        "net_low": float(net_low * 100),
        "net_high": float(net_high * 100),
        "schedule_min": float(min(schedules)),
        "schedule_max": float(max(schedules)),
        "years_positive": f"{int((years > 0).sum())}/{len(years)}",
    }


def main() -> None:
    df = load()
    print(f"{len(df):,} rows, {df['Symbol'].nunique()} stocks, "
          f"{int((~df['clean_outcome']).sum()):,} excluded for impossible moves")
    scored = out_of_sample_scores(df)
    scored = scored[scored["clean_outcome"]]
    names = list(RULES) + list(models())

    tables = []
    year = scored["Date"].dt.year
    for label, mask in (("choose 2018-2023", year <= SELECT_UNTIL), ("confirm 2024-2026", year > SELECT_UNTIL)):
        table = pd.DataFrame([evaluate(scored[mask], n) for n in names])
        table.insert(0, "period", label)
        tables.append(table)
        print(f"\n{label}\n" + table.drop(columns="period").to_string(index=False, float_format="{:.3f}".format))
    pd.concat(tables).to_csv(ROOT / "experiments" / "honest_baseline.csv", index=False)


def stress() -> None:
    """Would the winner survive how a person actually trades?"""
    scored = out_of_sample_scores(load())
    same_day = scored[scored["clean_outcome"]]
    late = scored[scored["clean_late"]].dropna(subset=["late"]).copy()
    late["Fwd_ret_10d"] = late["late"]
    late["excess"] = late["late"] - late.groupby("Date")["late"].transform("mean")
    # The average stays the whole market's; only what could be bought is narrowed.
    buyable = late[~late["locked"].astype(bool)].copy()

    names = ["rule: 10-day momentum", "current: random forest, up >1%", "XGBoost, beats the day"]
    results = []
    for title, table in (("same-day close", same_day), ("next-day close", late),
                         ("next-day close, not locked at circuit", buyable)):
        for period, mask in (("2018-2023", table["Date"].dt.year <= SELECT_UNTIL),
                             ("2024-2026", table["Date"].dt.year > SELECT_UNTIL)):
            rows = pd.DataFrame([evaluate(table[mask], n) for n in names])
            print(f"\n{title}, {period}\n" + rows.drop(columns="pooled_auc").to_string(
                index=False, float_format="{:.3f}".format))
            results.append(rows.assign(fill=title, period=period))
    pd.concat(results).to_csv(ROOT / "experiments" / "honest_baseline_stress.csv", index=False)


if __name__ == "__main__":
    import sys
    stress() if "stress" in sys.argv else main()
