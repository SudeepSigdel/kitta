"""
Price history in TimescaleDB: daily bars back to listing and minute bars.

Minute bars are kept from the first backfill onwards, so intraday history grows
every session. Longer timeframes are bucketed by the database on read.
"""

from datetime import date, datetime, timedelta, timezone
from typing import Iterable, Optional

from psycopg2.extras import execute_values
from psycopg2.pool import ThreadedConnectionPool

SCHEMA = """
CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE IF NOT EXISTS bars_daily (
    symbol text NOT NULL, adjusted boolean NOT NULL, day date NOT NULL,
    o double precision, h double precision, l double precision, c double precision NOT NULL, v double precision,
    PRIMARY KEY (symbol, adjusted, day)
);
SELECT create_hypertable('bars_daily', 'day', chunk_time_interval => INTERVAL '1 year', if_not_exists => TRUE);

CREATE TABLE IF NOT EXISTS bars_minute (
    symbol text NOT NULL, ts timestamptz NOT NULL,
    o double precision, h double precision, l double precision, c double precision NOT NULL, v double precision,
    PRIMARY KEY (symbol, ts)
);
SELECT create_hypertable('bars_minute', 'ts', chunk_time_interval => INTERVAL '7 days', if_not_exists => TRUE);
"""

INTRADAY = {"1m": "1 minute", "5m": "5 minutes", "15m": "15 minutes", "1h": "1 hour"}
CALENDAR = {"1D": None, "1W": "1 week", "1M": "1 month"}
TIMEFRAMES = (*INTRADAY, *CALENDAR)


def epoch_ms(value) -> int:
    if not isinstance(value, datetime):
        value = datetime(value.year, value.month, value.day, tzinfo=timezone.utc)
    return int(value.timestamp() * 1000)


class HistoryDB:
    def __init__(self, url: str):
        self.pool = ThreadedConnectionPool(1, 6, url)

    def _run(self, work):
        connection = self.pool.getconn()
        try:
            with connection, connection.cursor() as cursor:
                return work(cursor)
        finally:
            self.pool.putconn(connection, close=bool(connection.closed))

    def create_schema(self) -> None:
        self._run(lambda cursor: cursor.execute(SCHEMA))

    def upsert_daily(self, symbol: str, bars: Iterable[dict], adjusted: bool) -> int:
        """bars: {"t": "YYYY-MM-DD", "o", "h", "l", "c", "v"}. A later write of a day replaces it."""
        rows = [(symbol, adjusted, b["t"], b["o"], b["h"], b["l"], b["c"], b["v"]) for b in bars if b.get("c")]
        if rows:
            self._run(lambda cursor: execute_values(
                cursor,
                "INSERT INTO bars_daily (symbol, adjusted, day, o, h, l, c, v) VALUES %s "
                "ON CONFLICT (symbol, adjusted, day) DO UPDATE SET "
                "o = EXCLUDED.o, h = EXCLUDED.h, l = EXCLUDED.l, c = EXCLUDED.c, v = EXCLUDED.v",
                rows,
                page_size=2000,
            ))
        return len(rows)

    def upsert_minutes(self, rows: list[tuple], accumulate: bool = False) -> int:
        """
        rows: (symbol, ts, o, h, l, c, v). With accumulate, a row is one more
        observation of its minute: the open is kept, the range widens and volume
        adds up. Without it, the row is the finished bar.
        """
        update = (
            "h = GREATEST(bars_minute.h, EXCLUDED.h), l = LEAST(bars_minute.l, EXCLUDED.l), "
            "c = EXCLUDED.c, v = bars_minute.v + EXCLUDED.v"
            if accumulate
            else "o = EXCLUDED.o, h = EXCLUDED.h, l = EXCLUDED.l, c = EXCLUDED.c, v = EXCLUDED.v"
        )
        if rows:
            self._run(lambda cursor: execute_values(
                cursor,
                "INSERT INTO bars_minute (symbol, ts, o, h, l, c, v) VALUES %s "
                f"ON CONFLICT (symbol, ts) DO UPDATE SET {update}",
                rows,
                page_size=2000,
            ))
        return len(rows)

    def bars(self, symbol: str, timeframe: str, limit: int, before: Optional[int] = None, adjusted: bool = True) -> list[list]:
        """[[epoch_ms, o, h, l, c, v], ...] oldest first, the newest `limit` bars before `before`."""
        if timeframe not in TIMEFRAMES:
            raise ValueError(f"unknown timeframe {timeframe}")
        end = datetime.fromtimestamp(before / 1000, tz=timezone.utc) if before else None
        params = {"symbol": symbol, "limit": limit, "adjusted": adjusted}
        if timeframe in INTRADAY:
            bucket = "time_bucket(%(size)s::interval, ts, 'Asia/Kathmandu')"
            table, clock, where = "bars_minute", "ts", "symbol = %(symbol)s"
            params["size"] = INTRADAY[timeframe]
        else:
            bucket = "time_bucket(%(size)s::interval, day)" if CALENDAR[timeframe] else "day"
            table, clock, where = "bars_daily", "day", "symbol = %(symbol)s AND adjusted = %(adjusted)s"
            params["size"] = CALENDAR[timeframe]
            end = end.date() if end else None
        if end:
            where += f" AND {clock} < %(end)s"
            params["end"] = end
        query = (
            f"SELECT {bucket} AS t, first(COALESCE(o, c), {clock}), max(COALESCE(h, c)), "
            f"min(COALESCE(l, c)), last(c, {clock}), sum(v) FROM {table} WHERE {where} "
            "GROUP BY t ORDER BY t DESC LIMIT %(limit)s"
        )

        def work(cursor):
            cursor.execute(query, params)
            return cursor.fetchall()

        return [[epoch_ms(t), *values] for t, *values in reversed(self._run(work))]

    def latest_day(self, symbol: str = "NEPSE") -> Optional[date]:
        def work(cursor):
            cursor.execute("SELECT max(day) FROM bars_daily WHERE symbol = %s", (symbol,))
            return cursor.fetchone()[0]

        return self._run(work)

    def coverage(self) -> dict:
        def work(cursor):
            cursor.execute("SELECT count(DISTINCT symbol), count(*), min(day), max(day) FROM bars_daily WHERE adjusted")
            symbols, daily, first_day, last_day = cursor.fetchone()
            cursor.execute("SELECT count(*), min(ts), max(ts) FROM bars_minute")
            minutes, first_minute, last_minute = cursor.fetchone()
            return {
                "symbols": symbols,
                "daily_bars": daily,
                "daily_from": str(first_day) if first_day else None,
                "daily_to": str(last_day) if last_day else None,
                "minute_bars": minutes,
                "minute_from": first_minute.isoformat() if first_minute else None,
                "minute_to": last_minute.isoformat() if last_minute else None,
            }

        return self._run(work)
