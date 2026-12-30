"""
NEPSE secondary-market transaction costs for simulated trades.

Every rate lives here so a schedule change is a one-line edit. They are for
equity trades by resident individuals.

Capital gains tax depends on the day of the sale, see CGT_SCHEDULE. The latest
change (5% / 3.75% from 22 September 2026) is from ShareSansar's report of the
Gazette notice; the notice itself has not been read:
https://www.sharesansar.com/newsdetail/capital-gains-tax-rates-reduced-decision-published-in-gazette-2026-09-22
Held 365 days or less is short term. Published commission tables also disagree on
the middle tier (0.31% here, 0.30% elsewhere).
"""

from dataclasses import asdict, dataclass
from datetime import date, datetime, timedelta, timezone

# (upper bound of trade value in NPR, commission rate). The whole trade value
# is charged at the rate of the bracket it falls in (not marginally).
BROKER_COMMISSION_TIERS: tuple[tuple[float, float], ...] = (
    (50_000, 0.0036),
    (500_000, 0.0033),
    (2_000_000, 0.0031),
    (10_000_000, 0.0027),
    (float("inf"), 0.0024),
)
MIN_BROKER_COMMISSION = 10.0
SEBON_FEE_RATE = 0.00015
DP_CHARGE_PER_SELL = 25.0
# (first day in force, rate up to a year, rate over a year), oldest first.
CGT_SCHEDULE: tuple[tuple[date, float, float], ...] = (
    (date.min, 0.075, 0.05),
    (date(2026, 7, 17), 0.10, 0.075),
    (date(2026, 9, 22), 0.05, 0.0375),
)
LONG_TERM_HOLDING_DAYS = 365


def _money(value: float) -> float:
    return round(value + 0.0, 2)


@dataclass(frozen=True)
class FeeBreakdown:
    side: str
    trade_value: float
    broker_commission: float
    commission_rate: float
    sebon_fee: float
    dp_charge: float
    capital_gains_tax: float
    cgt_rate: float
    realized_gain: float  # before CGT; 0 for buys
    total_fees: float  # commission + SEBON + DP + CGT
    net_amount: float  # cash paid (buy) or received (sell)

    def to_dict(self) -> dict:
        return asdict(self)


def cgt_rates_on(day: date) -> tuple[float, float]:
    """(short term, long term) capital gains rates for a sale made on this day."""
    if isinstance(day, datetime):  # backtests pass pandas Timestamps
        day = day.date()
    return next((short, long) for start, short, long in reversed(CGT_SCHEDULE) if day >= start)


def broker_commission(trade_value: float) -> tuple[float, float]:
    """Return (commission, rate) for a trade value."""
    for upper, rate in BROKER_COMMISSION_TIERS:
        if trade_value <= upper:
            return _money(max(trade_value * rate, MIN_BROKER_COMMISSION)), rate
    raise AssertionError("unreachable: last tier is unbounded")


def buy_cost(price: float, qty: int) -> FeeBreakdown:
    value = _money(price * qty)
    commission, rate = broker_commission(value)
    sebon = _money(value * SEBON_FEE_RATE)
    fees = _money(commission + sebon)
    return FeeBreakdown(
        side="buy",
        trade_value=value,
        broker_commission=commission,
        commission_rate=rate,
        sebon_fee=sebon,
        dp_charge=0.0,
        capital_gains_tax=0.0,
        cgt_rate=0.0,
        realized_gain=0.0,
        total_fees=fees,
        net_amount=_money(value + fees),
    )


def sell_proceeds(
    price: float, qty: int, avg_cost: float, holding_days: int,
    cgt_rates: tuple[float, float] | None = None,
    sold_on: date | None = None,
) -> FeeBreakdown:
    """
    Cash received for a sale. avg_cost is the per-share cost basis including
    buy-side fees (NEPSE's WACC), so the taxable gain is net of both sides' fees.
    """
    value = _money(price * qty)
    commission, rate = broker_commission(value)
    sebon = _money(value * SEBON_FEE_RATE)
    dp = DP_CHARGE_PER_SELL
    gain = _money(value - commission - sebon - dp - avg_cost * qty)
    today = datetime.now(timezone(timedelta(hours=5, minutes=45))).date()
    short_rate, long_rate = cgt_rates or cgt_rates_on(sold_on or today)
    cgt_rate = long_rate if holding_days > LONG_TERM_HOLDING_DAYS else short_rate
    cgt = _money(gain * cgt_rate) if gain > 0 else 0.0
    fees = _money(commission + sebon + dp + cgt)
    return FeeBreakdown(
        side="sell",
        trade_value=value,
        broker_commission=commission,
        commission_rate=rate,
        sebon_fee=sebon,
        dp_charge=dp,
        capital_gains_tax=cgt,
        cgt_rate=cgt_rate if gain > 0 else 0.0,
        realized_gain=gain,
        total_fees=fees,
        net_amount=_money(value - fees),
    )
