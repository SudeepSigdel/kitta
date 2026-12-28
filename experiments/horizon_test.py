"""The test described in docs/horizon-test-plan.md. Run: python experiments/horizon_test.py"""

import numpy as np
import pandas as pd
from xgboost import XGBClassifier

import honest_baseline as base

COLUMN = "Fwd_ret_10d"  # the name evaluate() reads; holds the H-day return here
MODEL = "XGBoost, beats the day"


def prepare(df: pd.DataFrame, full: pd.DataFrame, horizon: int) -> pd.DataFrame:
    """Next-day-fill returns over `horizon` days, with their own clean-window screen."""
    close = full.groupby("Symbol")["Close"]
    broken = (close.pct_change().abs() > base.circuit_gap(full["Date"]) + 0.005).astype(float)
    ahead = broken.groupby(full["Symbol"]).transform(
        lambda s: s[::-1].rolling(horizon, min_periods=1).max()[::-1].shift(-2))
    outcome = full[["Date", "Symbol"]].copy()
    outcome["ret"] = close.shift(-(horizon + 1)) / close.shift(-1) - 1
    outcome["clean"] = ahead.fillna(0) == 0
    outcome["past"] = close.pct_change(horizon)
    out = df.merge(outcome, on=["Date", "Symbol"], how="left")
    out["clean"] = out["clean"].fillna(False).astype(bool)
    out[COLUMN] = out["ret"]
    usable = out[COLUMN].where(out["clean"])
    out["excess"] = out[COLUMN] - usable.groupby(out["Date"]).transform("mean")
    return out


def run(horizon: int, df: pd.DataFrame, full: pd.DataFrame) -> pd.DataFrame:
    base.HORIZON = horizon  # block length and rebalance schedules follow it
    data = prepare(df, full, horizon)
    ranks = [f"{c}_rank" for c in base.FEATURES]
    dates = np.sort(data["Date"].unique())
    scored = []
    for year in range(base.FIRST_TEST_YEAR, data["Date"].dt.year.max() + 1):
        first = np.searchsorted(dates, np.datetime64(f"{year}-01-01"))
        cutoff = dates[first - (horizon + 1)]
        train = data[(data["Date"] < cutoff) & data["clean"] & data[COLUMN].notna()]
        test = data[(data["Date"].dt.year == year) & data["clean"] & data[COLUMN].notna()].copy()
        model = XGBClassifier(n_estimators=300, max_depth=4, learning_rate=0.05, subsample=0.8,
                              colsample_bytree=0.8, min_child_weight=10, reg_alpha=0.1,
                              random_state=42, n_jobs=-1)
        model.fit(train[ranks], (train["excess"] > 0).astype(int))
        test[MODEL] = model.predict_proba(test[ranks])[:, 1]
        test["rule: momentum"] = test["past"]
        scored.append(test)
    scored = pd.concat(scored, ignore_index=True)
    # The average stays the whole market's; only what could be bought is narrowed.
    scored = scored[~scored["locked"].astype(bool)].dropna(subset=["rule: momentum"])

    rows = []
    year = scored["Date"].dt.year
    for period, mask in (("2018-2023", year <= base.SELECT_UNTIL), ("2024-2026", year > base.SELECT_UNTIL)):
        for name in (MODEL, "rule: momentum"):
            rows.append({"horizon": horizon, "period": period, **base.evaluate(scored[mask], name)})
    return pd.DataFrame(rows)


def main() -> None:
    df = base.load()
    full = pd.read_parquet(base.ROOT / "data" / "processed" / "all_stocks_features.parquet",
                           columns=["Date", "Symbol", "Close"])
    full["Date"] = pd.to_datetime(full["Date"])
    full = full.sort_values(["Symbol", "Date"]).reset_index(drop=True)
    table = pd.concat([run(h, df, full) for h in (20, 60)], ignore_index=True)
    table.to_csv(base.ROOT / "experiments" / "horizon_test.csv", index=False)
    print(table.drop(columns=["pooled_auc"]).to_string(index=False, float_format="{:.3f}".format))
    for horizon, group in table.groupby("horizon"):
        rows = group.set_index(["period", "name"])
        later, early = rows.loc[("2024-2026", MODEL)], rows.loc[("2018-2023", MODEL)]
        checks = [later["net_low"] > 0, later["auc_low"] > 0.5, early["net_pct"] > 0,
                  later["net_pct"] > rows.loc[("2024-2026", "rule: momentum")]["net_pct"]]
        print(f"{horizon} days: {'PASS' if all(checks) else 'FAIL'}  checks={[bool(c) for c in checks]}")


if __name__ == "__main__":
    main()
