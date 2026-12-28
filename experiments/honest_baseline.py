"""
Does any model pick stocks better than a one-line rule, after costs?

Reads the processed feature table and writes nothing but its own results.
Each test year is predicted by a model trained only on earlier years, with the
last 30 days before the test year left out so that no training label overlaps it.

Judged on three things, not on pooled AUC alone:
  day_auc  ranking skill within a single day (pooled AUC also rewards guessing
           whether the whole market rose, which a stock picker cannot use)
  excess   mean 10-day return of the daily top tenth minus the average stock
  net      what a holder of that top tenth, rebalanced every 10 days, earned over
           the average stock after paying to trade

Years up to 2023 are for choosing; 2024 onwards is read once, to confirm.

Run: python experiments/honest_baseline.py [stress]
"""

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

ROOT = Path(__file__).resolve().parent.parent
HORIZON = 10
ROUND_TRIP_COST = 0.01  # commission, SEBON fee and DP charge, both sides
SELECT_UNTIL = 2023
FIRST_TEST_YEAR = 2018
TOP_SHARE = 0.10
# A move beyond the 10% daily circuit is a bonus/rights adjustment, a new listing or bad data.
CIRCUIT = 0.11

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

    # Drop rows whose outcome window contains an impossible daily move: that
    # "return" is an accounting event, not something a holder gained or lost.
    daily = df.groupby("Symbol")["Close"].pct_change()
    broken = (daily.abs() > CIRCUIT).astype(float)
    ahead = broken.groupby(df["Symbol"]).transform(
        lambda s: s[::-1].rolling(HORIZON, min_periods=1).max()[::-1].shift(-1)
    )
    df["clean_outcome"] = ahead.fillna(0) == 0

    df = df.dropna(subset=FEATURES + ["Fwd_ret_10d"])
    df = df[np.isfinite(df[FEATURES]).all(axis=1)]
    day_mean = df.groupby("Date")["Fwd_ret_10d"].transform("mean")
    df["excess"] = df["Fwd_ret_10d"] - day_mean
    ranked = df.groupby("Date")[FEATURES].rank(pct=True)
    df[[f"{c}_rank" for c in FEATURES]] = ranked.to_numpy()
    df["excess_rank"] = df.groupby("Date")["excess"].rank(pct=True)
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
        test_mask = (df["Date"].dt.year == year) & df["clean_outcome"]
        train, test = df[train_mask], df[test_mask]
        scored = test[["Date", "Symbol", "Fwd_ret_10d", "excess"]].copy()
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


def block_interval(series: pd.Series, block: int = 3 * HORIZON, draws: int = 2000):
    """95% interval for a daily series, resampling runs of days since outcomes overlap."""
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
    day_auc = [roc_auc_score(beat.loc[g.index], g[name]) for _, g in s.groupby("Date")
               if beat.loc[g.index].nunique() == 2]

    # Trade every HORIZON days and pay only for the names that actually change.
    dates = np.sort(s["Date"].unique())[::HORIZON]
    held: set = set()
    net = []
    for date in dates:
        picks = set(top.loc[top["Date"] == date, "Symbol"])
        if not picks:
            continue
        turnover = len(picks - held) / len(picks)
        net.append(daily_excess.loc[date] - turnover * ROUND_TRIP_COST)
        held = picks

    low, high = block_interval(daily_excess)
    years = daily_excess.groupby(daily_excess.index.year).mean()
    return {
        "name": name,
        "day_auc": float(np.mean(day_auc)),
        "pooled_auc": float(roc_auc_score((s["Fwd_ret_10d"] > ROUND_TRIP_COST), s[name])),
        "excess_pct": float(daily_excess.mean() * 100),
        "excess_low": float(low * 100),
        "excess_high": float(high * 100),
        "net_pct": float(np.mean(net) * 100),
        "years_positive": f"{int((years > 0).sum())}/{len(years)}",
    }


def main() -> None:
    df = load()
    print(f"{len(df):,} rows, {df['Symbol'].nunique()} stocks, "
          f"{(~df['clean_outcome']).mean():.1%} excluded for impossible moves")
    scored = out_of_sample_scores(df)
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
    df = load()
    close = df.groupby("Symbol")["Close"]
    scored = out_of_sample_scores(df)
    extra = df[["Date", "Symbol"]].copy()
    # Signal after today's close, buy at tomorrow's: the first price anyone can get.
    extra["late"] = close.shift(-(HORIZON + 1)) / close.shift(-1) - 1
    # A stock locked at the upper circuit has no sellers to buy from.
    extra["locked"] = close.shift(-1) / df["Close"] - 1 > 0.095
    scored = scored.merge(extra, on=["Date", "Symbol"], how="left")

    late = scored.dropna(subset=["late"]).copy()
    late["Fwd_ret_10d"] = late["late"]
    late["excess"] = late["late"] - late.groupby("Date")["late"].transform("mean")
    buyable = late[~late["locked"].astype(bool)].copy()

    names = ["rule: 10-day momentum", "current: random forest, up >1%", "XGBoost, beats the day"]
    for title, table in (("same-day close", scored), ("next-day close", late),
                         ("next-day close, not locked at circuit", buyable)):
        for period, mask in (("2018-2023", table["Date"].dt.year <= SELECT_UNTIL),
                             ("2024-2026", table["Date"].dt.year > SELECT_UNTIL)):
            rows = pd.DataFrame([evaluate(table[mask], n) for n in names])
            print(f"\n{title}, {period}\n" + rows.drop(columns="pooled_auc").to_string(
                index=False, float_format="{:.3f}".format))


if __name__ == "__main__":
    import sys
    stress() if "stress" in sys.argv else main()
