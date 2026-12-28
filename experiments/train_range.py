"""Train the range model that passed experiments/range_test.py, on all data. Run: python experiments/train_range.py"""

import json

import numpy as np
import pandas as pd
from xgboost import XGBRegressor

import honest_baseline as base
from app.price_range import SIMPLE, volatilities


def main() -> None:
    df = base.load()
    full = pd.read_parquet(base.ROOT / "data" / "processed" / "all_stocks_features.parquet",
                           columns=["Date", "Symbol", "Close"])
    full["Date"] = pd.to_datetime(full["Date"])
    full = full.sort_values(["Symbol", "Date"]).reset_index(drop=True)
    data = df.merge(volatilities(full), on=["Date", "Symbol"], how="left").dropna(subset=SIMPLE + ["Fwd_ret_10d"])
    data = data[data["clean_outcome"].astype(bool)]
    inputs = SIMPLE + base.FEATURES

    model = XGBRegressor(n_estimators=300, max_depth=4, learning_rate=0.05, subsample=0.8,
                         colsample_bytree=0.8, min_child_weight=10, random_state=42, n_jobs=-1)
    model.fit(data[inputs], np.log(data["Fwd_ret_10d"].abs() + 0.005))
    size = np.exp(model.predict(data[inputs]))
    multipliers = (data["Fwd_ret_10d"] / size).quantile([0.1, 0.9]).tolist()

    out = base.ROOT / "data" / "processed" / "models"
    out.mkdir(parents=True, exist_ok=True)
    model.save_model(out / "range_model.json")
    (out / "range_meta.json").write_text(json.dumps(
        {"inputs": inputs, "multipliers": multipliers, "rows": len(data),
         "trained_to": str(data["Date"].max().date())}, indent=1))
    print(len(data), "rows; multipliers", multipliers)


if __name__ == "__main__":
    main()
