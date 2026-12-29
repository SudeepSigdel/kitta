"""The day's full trade list: who bought from whom, how much and at what price."""

import csv
import gzip
import os
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Optional

from app.trading.calendar import MARKET_CLOSE_HOUR

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
FLOORSHEET_DIR = PROJECT_ROOT / "data" / "history" / "floorsheet"
FIELDS = [
    "contractId", "stockSymbol", "buyerMemberId", "sellerMemberId",
    "contractQuantity", "contractRate", "contractAmount", "tradeTime",
]
TOP = 5


def still_trading(session: str, now: datetime) -> bool:
    """A sheet for today is unfinished until the close, however well its count matches."""
    return session == now.date().isoformat() and now.hour < MARKET_CLOSE_HOUR


def complete_session(rows: list, total_transactions: Optional[float]) -> str:
    """
    The session date of a complete sheet. Raises when the list mixes days or does not
    hold as many trades as the exchange counted, because a partial day cannot be told
    from a full one later.
    """
    dates = {row.get("businessDate") for row in rows}
    if len(dates) != 1 or None in dates:
        raise ValueError(f"floorsheet covers {len(dates)} sessions")
    count = len({row["contractId"] for row in rows})
    if total_transactions is None or count != int(total_transactions):
        raise ValueError(f"floorsheet has {count} trades, the exchange counted {total_transactions}")
    return dates.pop()


def save(rows: list, session: str, root: Path = FLOORSHEET_DIR) -> Path:
    path = root / f"{session}.csv.gz"
    root.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    with gzip.open(temporary, "wt", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    os.replace(temporary, path)
    return path


def broker_summary(rows: list) -> dict:
    """For each share, the brokers who bought the most and sold the most, by quantity."""
    bought, sold, names, traded = defaultdict(float), defaultdict(float), {}, defaultdict(float)
    for row in rows:
        symbol, quantity = row["stockSymbol"], float(row["contractQuantity"])
        buyer, seller = str(row["buyerMemberId"]), str(row["sellerMemberId"])
        bought[symbol, buyer] += quantity
        sold[symbol, seller] += quantity
        traded[symbol] += quantity
        names[buyer] = row.get("buyerBrokerName") or names.get(buyer) or buyer
        names[seller] = row.get("sellerBrokerName") or names.get(seller) or seller

    def top(totals: dict) -> dict:
        ranked = defaultdict(list)
        for (symbol, broker), quantity in sorted(totals.items(), key=lambda item: (-item[1], item[0])):
            if len(ranked[symbol]) < TOP:
                ranked[symbol].append(
                    {"broker": broker, "name": names[broker], "quantity": quantity,
                     "share": round(quantity / traded[symbol], 4)}
                )
        return ranked

    buyers, sellers = top(bought), top(sold)
    return {s: {"quantity": traded[s], "buyers": buyers[s], "sellers": sellers[s]} for s in traded}
