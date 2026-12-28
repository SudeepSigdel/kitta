"""
Where the range model's 80% holds and where it does not: calm against volatile
times, calm against volatile stocks, and by sector. Nothing is tuned from this.
Run: python experiments/range_coverage.py
"""

import pandas as pd

import honest_baseline as base
from app.price_range import SIMPLE
from range_test import MODEL, score

VOLATILITY = SIMPLE[1]  # EWMA, known on the day of the forecast


def table(scored: pd.DataFrame, group: pd.Series, name: str) -> pd.DataFrame:
    out = scored.groupby(group, observed=True).agg(forecasts=(f"inside:{MODEL}", "size"), inside=(f"inside:{MODEL}", "mean"))
    out.insert(0, "split", name)
    return out.rename_axis("group").reset_index()


def main() -> None:
    scored = score()
    scored = scored[scored["Date"].dt.year > base.SELECT_UNTIL].copy()
    sectors = pd.read_csv(base.ROOT / "data" / "reference" / "nepse_universe.csv")
    columns = {c.lower(): c for c in sectors.columns}
    scored["sector"] = scored["Symbol"].map(sectors.set_index(columns["symbol"])[columns["sector"]]).fillna("Unknown")

    labels = ["calm", "middle", "volatile"]
    # Ranked over whole days, so "volatile times" means the market as a whole was swinging.
    market = scored.groupby("Date")[VOLATILITY].median()
    scored["market"] = scored["Date"].map(pd.qcut(market, 3, labels=labels))
    scored["stock"] = scored.groupby("Date")[VOLATILITY].transform(
        lambda s: pd.qcut(s.rank(method="first"), 3, labels=labels).astype(str) if len(s) >= 3 else "middle")

    result = pd.concat([
        table(scored, scored["market"], "market that month"),
        table(scored, scored["stock"], "this stock against others"),
        table(scored, scored["sector"], "sector"),
        table(scored, scored["Date"].dt.year, "year"),
    ], ignore_index=True)
    result.to_csv(base.ROOT / "experiments" / "range_coverage.csv", index=False)
    print(result.to_string(index=False, float_format="{:.3f}".format))


if __name__ == "__main__":
    main()
