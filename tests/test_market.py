"""Market data parsing, caching and screener maths (no network)."""

from datetime import datetime

import pandas as pd
import pytest

from types import SimpleNamespace

from app import rate_limit
from app.market import merolagani
from app.market.live import LiveSource, parse_totals
from app.market.screener import build_rows, technicals
from app.market.service import MarketService
from app.trading.calendar import NEPAL_TZ
from app.api.routes.chart import bucket_daily
from app.trading.calendar import NEPAL_TZ
from automation import capture_history, market_history, notify
from automation.scheduler import model_family, next_run
from scrapper import fundamentals_scraper

SUMMARY = {
    "mt": "ok",
    "overall": {"d": "2026/12/28 03:00:00", "t": "1000.5", "q": "10", "tn": "3", "st": "2", "mc": "5e6", "fc": "1e6"},
    "turnover": {"detail": [
        {"s": "AAA", "lp": 110.0, "t": 900.0, "pc": 10.0, "h": 111.0, "l": 100.0, "op": 100.0, "q": 8.0},
        {"s": "BBB", "lp": 95.0, "t": 100.5, "pc": -5.0, "h": 100.0, "l": 95.0, "op": 99.0, "q": 2.0},
    ]},
    "stock": {"detail": [{"s": "AAA", "lp": 110.0, "c": 10.0, "q": 8.0}]},
    "sector": {"detail": [{"s": "Small", "t": 1.0, "q": 1.0}, {"s": "Big", "t": 9.0, "q": 1.0}]},
    "broker": {"detail": [{"b": "1", "n": "One", "p": 1.0, "s": 2.0, "t": 3.0}]},
}

COMPANY_PAGE = """
<table id="accordion">
<tr><th>Sector</th><td>Commercial Banks</td></tr>
<tr><th>Shares Outstanding</th><td>1,000.50</td></tr>
<tr><th>52 Weeks High - Low</th><td>1,200.00-900.00</td></tr>
<tr><th>EPS</th><td>33.89 (FY:083-084, Q:1)</td></tr>
<tr><th>Book Value</th><td>233.90</td></tr>
<tr><th>% Dividend</th><td>10.80 (FY:082-083)</td></tr>
<tr><td>1.</td><td>10.80%</td> <td>(FY: 082-083)</td></tr>
</table>
"""


def test_market_summary_is_normalised():
    data = merolagani.parse_market_summary(SUMMARY)

    assert data["session_date"] == "2026-12-28"
    assert data["breadth"] == {"advancers": 1, "decliners": 1, "unchanged": 0}
    assert [s["sector"] for s in data["sectors"]] == ["Big", "Small"]
    assert data["quotes"][0]["change"] == 10.0 and data["quotes"][1]["change"] is None


@pytest.mark.parametrize("payload", [{}, {"mt": "error"}, {"mt": "ok", "turnover": {"detail": []}}])
def test_bad_market_summary_is_rejected(payload):
    with pytest.raises(ValueError):
        merolagani.parse_market_summary(payload)


def test_company_page_fields_are_parsed():
    facts = merolagani.parse_company(COMPANY_PAGE)

    assert facts["shares_outstanding"] == 1000.5
    assert (facts["week52_high"], facts["week52_low"]) == (1200.0, 900.0)
    assert facts["eps"] == 33.89 and facts["eps_period"] == "083-084, Q:1"
    assert facts["pe"] is None
    assert facts["dividends"] == [{"fiscal_year": "082-083", "percent": 10.8}]


def test_history_keeps_one_bar_per_day():
    bar = int(datetime(2026, 12, 27, 12).timestamp())
    payload = {"s": "ok", "t": [bar, bar + 60], "o": [1, 2], "h": [1, 2], "l": [1, 2], "c": [1, 2], "v": [5, 6]}

    assert [b["c"] for b in merolagani.parse_history(payload)] == [2]
    assert merolagani.parse_history({"s": "no_data"}) == []


def test_service_serves_the_last_good_value_when_the_source_fails(tmp_path):
    now = [0.0]

    class Source:
        fail = False

        def fetch_market_summary(self):
            if self.fail:
                raise ConnectionError("down")
            return merolagani.parse_market_summary(SUMMARY)

    source = Source()
    service = MarketService(tmp_path / "none.csv", source=source, market_open=lambda: True, clock=lambda: now[0])

    first = service.snapshot()
    source.fail, now[0] = True, 100.0
    second = service.snapshot()

    assert not first["stale"] and second["stale"]
    assert second["value"] == first["value"] and second["fetched_at"] == first["fetched_at"]


def test_service_returns_none_when_it_has_never_had_data(tmp_path):
    class Source:
        def fetch_market_summary(self):
            raise ConnectionError("down")

    assert MarketService(tmp_path / "none.csv", source=Source()).snapshot() is None


def test_fundamentals_scraper_keeps_old_rows_and_refuses_a_bad_run(tmp_path):
    path = str(tmp_path / "fundamentals.csv")

    def good(symbol):
        return {"sector": "X", "eps": 5.0}

    def flaky(symbol):
        if symbol == "BBB":
            raise ValueError("boom")
        return {"sector": "X", "eps": 7.0}

    assert fundamentals_scraper.scrape(["AAA", "BBB"], path, 0, fetch=good) == 0
    assert fundamentals_scraper.scrape(["AAA", "BBB"], path, 0, fetch=flaky) == 0
    rows = fundamentals_scraper.load_previous(path)
    assert (rows["AAA"]["eps"], rows["BBB"]["eps"]) == ("7.0", "5.0")

    def broken(symbol):
        raise ValueError("site changed")

    assert fundamentals_scraper.scrape(["AAA", "BBB"], path, 0, fetch=broken) == 1
    assert fundamentals_scraper.load_previous(path) == rows
    assert MarketService(tmp_path / "fundamentals.csv").fundamentals()["AAA"]["eps"] == 7.0


def test_screener_ratios_follow_the_current_price():
    history = pd.DataFrame(
        {"Date": pd.date_range("2026-01-01", periods=30), "Close": range(100, 130), "Volume": [10] * 29 + [30],
         "RSI_14": [50.0] * 30}
    )
    quote = {"symbol": "AAA", "price": 150.0}
    facts = {"AAA": {"eps": 10.0, "book_value": 100.0, "shares_outstanding": 2.0, "week52_high": 200.0, "week52_low": 100.0}}

    row = build_rows([quote], facts, {"AAA": technicals(history)}, {}, "2026-02-02")[0]
    stale = build_rows([quote], facts, {"AAA": technicals(history)}, {}, "2026-06-01")[0]

    assert (row["pe"], row["pbv"], row["market_cap"], row["week52_position"]) == (15.0, 1.5, 300.0, 50.0)
    assert row["volume_ratio"] == 3.0
    assert row["return_1w"] == pytest.approx((129 / 124 - 1) * 100, abs=1e-3)
    assert row["return_1y"] is None and row["vs_sma200"] is None
    assert "rsi" not in stale and stale["pe"] == 15.0


def test_scheduler_runs_after_the_close_and_retrains_both_on_sunday():
    before = datetime(2026, 12, 27, 12, tzinfo=NEPAL_TZ)  # a Sunday
    after = datetime(2026, 12, 27, 19, tzinfo=NEPAL_TZ)

    assert next_run(before, 18).day == 27 and next_run(after, 18).day == 28
    assert model_family(before) == "both"
    assert model_family(datetime(2026, 12, 28, tzinfo=NEPAL_TZ)) == "xgboost"


NEPSE_RESPONSES = {
    "IsNepseOpen": {"isOpen": "OPEN", "asOf": "2026-12-28T12:00:00"},
    "PriceVolume": [
        {"symbol": "AAA", "lastTradedPrice": 105.0, "previousClose": 100.0, "totalTradeQuantity": 5},
        {"symbol": "BBB", "lastTradedPrice": 95.0, "previousClose": 100.0, "percentageChange": -5.0},
    ],
    "LiveMarket": [{"symbol": "AAA", "lastTradedPrice": 112.0, "previousClose": 100.0, "percentageChange": 12.0,
                    "highPrice": 113.0}],
    "Summary": {"Total Turnover Rs:": 2000.0},
    "NepseIndex": {"NEPSE Index": {"currentValue": 2600.0, "change": 10.0, "perChange": 0.4}},
    "NepseSubIndices": {"Hydro": {"currentValue": 1.0, "perChange": 2.0}},
}


class Backup:
    fail = False

    def fetch_market_summary(self):
        if self.fail:
            raise ConnectionError("down")
        return merolagani.parse_market_summary(SUMMARY)


def test_live_source_prefers_the_exchange_and_fills_gaps_from_the_backup():
    data = LiveSource("http://api", backup=Backup(), http_get=NEPSE_RESPONSES.__getitem__).fetch_market_summary()
    quote = data["quotes"][0]

    assert data["source"] == "nepse" and data["market_open"] is True
    assert (quote["price"], quote["high"]) == (112.0, 113.0)  # live feed beats both other sources
    assert (quote["low"], quote["open"]) == (100.0, 100.0)  # only the backup knows these here
    assert data["totals"]["turnover"] == 2000.0 and data["totals"]["transactions"] == 3.0
    assert data["breadth"]["advancers"] == 1 and data["sectors"][0]["sector"] == "Big"
    assert data["index"]["value"] == 2600.0

    without_bbb = {**NEPSE_RESPONSES, "PriceVolume": NEPSE_RESPONSES["PriceVolume"][:1]}
    data = LiveSource("http://api", backup=Backup(), http_get=without_bbb.__getitem__).fetch_market_summary()
    assert [q["symbol"] for q in data["quotes"]] == ["AAA", "BBB"]  # backup-only listings are kept


def test_live_source_does_not_mix_sessions():
    newer = {**NEPSE_RESPONSES, "IsNepseOpen": {"isOpen": "OPEN", "asOf": "2026-12-29T12:00:00"}}
    data = LiveSource("http://api", backup=Backup(), http_get=newer.__getitem__).fetch_market_summary()

    assert data["quotes"][0]["low"] is None and data["sectors"] == []


def test_live_source_falls_back_both_ways():
    def down(path):
        raise ConnectionError("down")

    backup = Backup()
    assert LiveSource("http://api", backup=backup, http_get=down).fetch_market_summary()["source"] == "merolagani"

    backup.fail = True
    data = LiveSource("http://api", backup=backup, http_get=NEPSE_RESPONSES.__getitem__).fetch_market_summary()
    assert data["source"] == "nepse" and data["brokers"] == []
    with pytest.raises(ConnectionError):
        LiveSource("http://api", backup=backup, http_get=down).fetch_market_summary()


def test_history_capture_writes_one_file_per_kind_and_replaces_reruns(tmp_path):
    snapshot = merolagani.parse_market_summary(SUMMARY)
    capture_history.capture(snapshot, tmp_path)
    written = capture_history.capture(snapshot, tmp_path)

    assert sorted(p.parent.name for p in written) == ["brokers", "quotes", "sectors"]
    assert pd.read_csv(tmp_path / "quotes" / "2026-12-28.csv.gz")["symbol"].tolist() == ["AAA", "BBB"]
    assert not list(tmp_path.rglob("*.tmp"))


def test_notify_is_quiet_without_credentials_and_never_prints_the_token(monkeypatch, capsys):
    monkeypatch.delenv("TELEGRAM_BOT_TOKEN", raising=False)
    assert notify.notify("hello") is False

    def boom(url, **kwargs):
        raise RuntimeError(f"failed for {url}")

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "secret-token")
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "1")
    monkeypatch.setattr(notify.httpx, "post", boom)
    assert notify.notify("hello") is False
    assert "secret-token" not in capsys.readouterr().out


def test_minute_bars_keep_traded_minutes_in_order_and_skip_blank_ones():
    payload = {"s": "ok", "t": [1798434060, 1798434000, 1798434120], "o": [2, 1, 3], "h": [2, 1, 3],
               "l": [2, 1, 3], "c": [2, 1, None], "v": [20, 10, 30]}
    bars = merolagani.parse_minutes(payload)

    assert [b[4] for b in bars] == [1, 2]
    assert bars[0][0] < bars[1][0]


def test_daily_bars_group_into_weeks_and_months():
    bar = lambda day, c, v: {"t": day, "o": c - 1, "h": c + 1, "l": c - 2, "c": c, "v": v}
    bars = [bar("2026-11-30", 10, 5), bar("2026-12-01", 12, 5), bar("2026-12-07", 9, 1)]

    weeks = bucket_daily(bars, "1W")
    assert [w[1:] for w in weeks] == [[9, 13, 8, 12, 10], [8, 10, 7, 9, 1]]
    assert len(bucket_daily(bars, "1M")) == 2


def test_recorder_counts_only_volume_traded_since_the_last_poll():
    class FakeDB:
        minutes, daily = [], []

        def upsert_minutes(self, rows, accumulate=False):
            self.minutes.append(rows)

        def upsert_daily(self, symbol, bars, adjusted):
            self.daily.append((symbol, adjusted, bars[0]["c"]))

    db = FakeDB()
    recorder = market_history.Recorder(db)
    now = datetime(2026, 12, 29, 12, 0, 30, tzinfo=NEPAL_TZ)
    snapshot = lambda volume, day="2026-12-29": {"session_date": day, "quotes": [{"symbol": "AAA", "price": 100, "volume": volume}]}

    recorder.record(snapshot(500), now)
    recorder.record(snapshot(650), now)
    assert [m[0][6] for m in db.minutes] == [0, 150]
    assert ("AAA", True, 100) in db.daily and ("AAA", False, 100) in db.daily
    # A holiday still shows the previous session: nothing is written.
    assert recorder.record(snapshot(650, "2026-12-28"), now) == 0


def test_rate_limits_follow_the_visitor_behind_a_proxy(monkeypatch):
    request = SimpleNamespace(headers={"CF-Connecting-IP": "203.0.113.9"}, client=SimpleNamespace(host="172.20.0.5"))

    monkeypatch.setattr(rate_limit.settings, "client_ip_header", "")
    assert rate_limit.client_address(request) == "172.20.0.5"
    monkeypatch.setattr(rate_limit.settings, "client_ip_header", "CF-Connecting-IP")
    assert rate_limit.client_address(request) == "203.0.113.9"


def test_latest_bonus_is_read_from_outside_the_dividend_table():
    page = COMPANY_PAGE + (
        '<tr><th><a href="#bonus-panel">% Bonus </a></th>'
        '<td> 5.00 <span> (FY:082-083)</span> </td></tr>'
    )
    parsed = merolagani.parse_company(page)
    assert (parsed["bonus_pct"], parsed["bonus_period"]) == (5.0, "082-083")
    assert merolagani.parse_company(COMPANY_PAGE)["bonus_pct"] is None


def test_a_zero_market_value_during_trading_is_treated_as_not_known():
    totals = parse_totals({"Total Turnover Rs:": 5.0, "Total Market Capitalization Rs:": 0, "Total Float Market Capitalization Rs:": 0})
    assert (totals["turnover"], totals["market_cap"], totals["float_market_cap"]) == (5.0, None, None)


def test_the_backup_source_cannot_fill_the_market_value_with_zero():
    during_trading = {**SUMMARY, "overall": {**SUMMARY["overall"], "mc": "0", "fc": "0"}}
    totals = merolagani.parse_market_summary(during_trading)["totals"]
    assert (totals["market_cap"], totals["float_market_cap"]) == (None, None)

