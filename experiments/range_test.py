"""The test described in docs/range-test-plan.md. Run: python experiments/range_test.py"""

import numpy as np
import pandas as pd
from xgboost import XGBRegressor

import honest_baseline as base

LEVELS = (0.1, 0.9)
SIMPLE = ["last 20 days", "EWMA 0.94", "last 250 days"]
MODEL = "XGBoost"
FLOOR = 0.002  # a daily volatility below this is a stock that did not trade


def volatilities(full: pd.DataFrame) -> pd.DataFrame:
    """Each simple method's volatility, from returns up to and including each day."""
    daily = full.groupby("Symbol")["Close"].pct_change()
    # An adjustment or bad print is not volatility.
    daily = daily.where(daily.abs() <= base.circuit_gap(full["Date"]) + 0.005)
    grouped = daily.groupby(full["Symbol"])
    out = full[["Date", "Symbol"]].copy()
    out[SIMPLE[0]] = grouped.transform(lambda s: s.rolling(20, min_periods=15).std())
    out[SIMPLE[1]] = grouped.transform(lambda s: np.sqrt((s ** 2).ewm(alpha=0.06, min_periods=15).mean()))
    out[SIMPLE[2]] = grouped.transform(lambda s: s.rolling(250, min_periods=60).std())
    out[SIMPLE] = out[SIMPLE].clip(lower=FLOOR)
    return out


def pinball(actual, predicted, level):
    error = actual - predicted
    return np.maximum(level * error, (level - 1) * error)


def main() -> None:
    df = base.load()
    full = pd.read_parquet(base.ROOT / "data" / "processed" / "all_stocks_features.parquet",
                           columns=["Date", "Symbol", "Close"])
    full["Date"] = pd.to_datetime(full["Date"])
    full = full.sort_values(["Symbol", "Date"]).reset_index(drop=True)
    data = df.merge(volatilities(full), on=["Date", "Symbol"], how="left").dropna(subset=SIMPLE + ["Fwd_ret_10d"])
    data = data[data["clean_outcome"].astype(bool)]
    inputs = SIMPLE + base.FEATURES
    dates = np.sort(data["Date"].unique())

    scored = []
    for year in range(base.FIRST_TEST_YEAR, data["Date"].dt.year.max() + 1):
        cutoff = dates[np.searchsorted(dates, np.datetime64(f"{year}-01-01")) - 11]
        train = data[data["Date"] < cutoff].copy()
        test = data[data["Date"].dt.year == year].copy()
        model = XGBRegressor(n_estimators=300, max_depth=4, learning_rate=0.05, subsample=0.8,
                             colsample_bytree=0.8, min_child_weight=10, random_state=42, n_jobs=-1)
        model.fit(train[inputs], np.log(train["Fwd_ret_10d"].abs() + 0.005))
        train[MODEL], test[MODEL] = np.exp(model.predict(train[inputs])), np.exp(model.predict(test[inputs]))
        for name in SIMPLE + [MODEL]:
            multipliers = (train["Fwd_ret_10d"] / train[name]).quantile(list(LEVELS)).to_numpy()
            low, high = test[name] * multipliers[0], test[name] * multipliers[1]
            actual = test["Fwd_ret_10d"]
            test[f"loss:{name}"] = pinball(actual, low, LEVELS[0]) + pinball(actual, high, LEVELS[1])
            test[f"inside:{name}"] = (actual >= low) & (actual <= high)
            test[f"width:{name}"] = high - low
        scored.append(test)
    scored = pd.concat(scored, ignore_index=True)

    year = scored["Date"].dt.year
    periods = {"2018-2023": year <= base.SELECT_UNTIL, "2024-2026": year > base.SELECT_UNTIL}
    daily = {p: scored[m].groupby("Date")[[f"loss:{n}" for n in SIMPLE + [MODEL]]].mean() for p, m in periods.items()}
    rows = []
    for period, mask in periods.items():
        for name in SIMPLE + [MODEL]:
            rows.append({"period": period, "method": name,
                         "loss": daily[period][f"loss:{name}"].mean(),
                         "coverage": scored.loc[mask, f"inside:{name}"].mean(),
                         "median_width": scored.loc[mask, f"width:{name}"].median()})
    table = pd.DataFrame(rows)
    table.to_csv(base.ROOT / "experiments" / "range_test.csv", index=False)
    print(table.to_string(index=False, float_format="{:.4f}".format))

    best = min(SIMPLE, key=lambda n: daily["2018-2023"][f"loss:{n}"].mean())
    difference = daily["2024-2026"][f"loss:{MODEL}"] - daily["2024-2026"][f"loss:{best}"]
    low, high = base.block_interval(difference, 30)
    coverage = table.set_index(["period", "method"])["coverage"]
    model_wins = high < 0 and 0.75 <= coverage["2024-2026", MODEL] <= 0.85
    print(f"baseline={best}  model minus baseline {difference.mean():.5f} ({low:.5f} to {high:.5f})")
    print("SHIPS:", MODEL if model_wins else best if 0.75 <= coverage["2024-2026", best] <= 0.85 else "nothing")
    for period, mask in periods.items():
        by_year = scored[mask].groupby(year[mask])[f"inside:{best}"].mean().round(3).to_dict()
        print("baseline coverage by year", period, by_year)


if __name__ == "__main__":
    main()
