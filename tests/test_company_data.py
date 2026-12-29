"""Floorsheet capture and the nightly company refresh (no network)."""

import csv
import gzip
from datetime import date, datetime

import httpx
import pytest

from app.market import company_store, floorsheet, sharesansar
from app.trading.calendar import NEPAL_TZ
from automation import company_data

TODAY = date(2026, 12, 29)


def trade(contract, buyer, seller, quantity, symbol="NABIL", day="2026-12-28"):
    return {
        "contractId": contract, "stockSymbol": symbol, "buyerMemberId": buyer, "sellerMemberId": seller,
        "buyerBrokerName": f"Broker {buyer}", "sellerBrokerName": f"Broker {seller}",
        "contractQuantity": quantity, "contractRate": 500.0, "contractAmount": quantity * 500.0,
        "tradeTime": f"{day}T12:00:00", "businessDate": day,
    }


@pytest.mark.parametrize("rows,total", [
    ([trade(1, "1", "2", 10)], 2),
    ([trade(1, "1", "2", 10), trade(1, "1", "2", 10)], 2),
    ([trade(1, "1", "2", 10), trade(2, "1", "2", 10, day="2026-12-27")], 2),
    ([], 0),
    ([trade(1, "1", "2", 10)], None),
])
def test_a_floorsheet_that_may_be_partial_is_refused(rows, total):
    with pytest.raises(ValueError):
        floorsheet.complete_session(rows, total)


def test_todays_sheet_is_unfinished_until_the_close():
    noon = datetime(2026, 12, 29, 12, 0, tzinfo=NEPAL_TZ)
    assert floorsheet.still_trading("2026-12-29", noon)
    assert not floorsheet.still_trading("2026-12-28", noon)
    assert not floorsheet.still_trading("2026-12-29", noon.replace(hour=15))


def test_floorsheet_is_saved_and_brokers_ranked(tmp_path):
    rows = [trade(1, "1", "2", 30), trade(2, "3", "2", 70)]
    path = floorsheet.save(rows, floorsheet.complete_session(rows, 2), tmp_path)
    with gzip.open(path, "rt", encoding="utf-8") as handle:
        assert [r["contractId"] for r in csv.DictReader(handle)] == ["1", "2"]
    summary = floorsheet.broker_summary(rows)["NABIL"]
    assert [(b["broker"], b["share"]) for b in summary["buyers"]] == [("3", 0.7), ("1", 0.3)]
    assert summary["sellers"] == [{"broker": "2", "name": "Broker 2", "quantity": 100.0, "share": 1.0}]


PAGE = '<meta name="_token" content="tok" /><div id="companyid" style="display:none">16</div>'
TABLES = {
    "company-dividend": [{"year": "2082/2083", "bonus_share": "5.00", "cash_dividend": "10.8",
                          "announcement_date": "2026-09-07", "bookclose_date": "2027-01-05 [Open]"}],
    "company-agm": [{"agm": "42nd AGM", "venue_time": "<p>Hall (9:30 AM)</p>", "meeting_date": "2027-01-10",
                     "bookclose_date": "2027-01-05"}],
    "company-rightshare": [{"ratio_value": "1:0.50", "issue_price": "100.00", "total_units": "5",
                            "final_date": "2026-11-27", "opening_date": "2027-01-01", "closing_date": "2027-01-21",
                            "announcement_link": "javascript:alert(1)"}],
    "company-announcements": [{"title": "<a href='x'>A &amp; B notice</a>", "slug": "a-notice", "published_date": "2026-12-15"}],
    "company-news": [{"title": "Bad link", "slug": "../x?y", "published_date": "2026-12-20"}],
}


def client(failing=()):
    def handle(request):
        path = request.url.path.strip("/")
        if request.method == "GET":
            return httpx.Response(404) if path.endswith("zzz") else httpx.Response(200, text=PAGE)
        assert request.headers["X-CSRF-Token"] == "tok"
        return httpx.Response(500) if path in failing else httpx.Response(200, json={"data": TABLES[path]})

    return sharesansar.Client(delay=0, http=httpx.Client(transport=httpx.MockTransport(handle)))


def test_company_tables_keep_facts_and_only_safe_links():
    data = client().company("NABIL")
    assert data["dividends"][0] == {"fiscal_year": "2082/2083", "bonus_pct": 5.0, "cash_pct": 10.8,
                                    "announced": "2026-09-07", "book_close": "2027-01-05"}
    assert data["announcements"] == [{"date": "2026-12-15", "title": "A & B notice",
                                      "url": "https://www.sharesansar.com/announcementdetail/a-notice"}]
    assert data["news"] == []
    assert data["rights"][0]["url"] is None
    assert client().company("zzz") is None


def test_a_table_that_fails_keeps_its_earlier_value_and_date(tmp_path):
    company_store.merge_company("NABIL", client().company("NABIL"), date(2026, 12, 20), tmp_path)
    company_data.refresh(["NABIL"], client(failing={"company-agm"}), TODAY, root=tmp_path)
    record = company_store.read_company("nabil", tmp_path)
    assert record["agms"][0]["name"] == "42nd AGM"
    assert record["checked"]["agms"] == "2026-12-20"
    assert record["checked"]["dividends"] == "2026-12-29"


def test_calendar_lists_what_is_still_ahead_once(tmp_path):
    company_store.merge_company("NABIL", client().company("NABIL"), TODAY, tmp_path)
    events = company_store.upcoming(TODAY, tmp_path, tmp_path / 'none.json')
    assert [(e["date"], e["kind"]) for e in events] == [
        ("2027-01-01", "right_opens"), ("2027-01-05", "book_close"),
        ("2027-01-10", "agm"), ("2027-01-21", "right_closes"),
    ]
    # An open right share window stays until it closes.
    later = company_store.upcoming(date(2027, 1, 15), tmp_path, tmp_path / 'none.json')
    assert [e["kind"] for e in later] == ["right_closes"]


def test_the_refresh_stops_when_the_site_keeps_failing(tmp_path):
    class Down:
        calls = 0

        def company(self, symbol):
            self.calls += 1
            raise httpx.ConnectError("down")

    down = Down()
    assert company_data.refresh([f"S{i}" for i in range(40)], down, TODAY, root=tmp_path) == 1
    assert down.calls == company_data.GIVE_UP_AFTER


@pytest.mark.parametrize("symbol", ["../config", "A" * 20, "a/b", ""])
def test_symbols_cannot_name_other_files(symbol):
    assert company_store.safe_name(symbol) is None


def test_an_ipo_is_listed_until_it_closes(tmp_path):
    rows = [{"company": {"symbol": "<a href='x'>KPL</a>", "companyname": "<a>Kantipur Pharma</a>"},
             "issue_price": "100.00", "total_units": "729000.00", "opening_date": "2027-01-01",
             "closing_date": "2027-01-06", "announcement_link": "https://evil.example/x"}]

    class Site:
        def ipos(self):
            return sharesansar.parse_ipos(rows)

    path = tmp_path / "issues.json"
    company_data.refresh_list("ipos", Site().ipos, TODAY, path)
    events = company_store.upcoming(TODAY, tmp_path / "company", path)
    assert [(e["kind"], e["symbol"], e["url"]) for e in events] == [("ipo_opens", "KPL", None), ("ipo_closes", "KPL", None)]
    assert company_store.upcoming(date(2027, 1, 7), tmp_path / "company", path) == []


def test_fund_values_are_kept_through_a_failed_read(tmp_path):
    rows = [{"symbol": "SEF", "companyname": "Siddhartha Equity Fund", "weekly_nav_price": "10.83",
             "weekly_date": "2026-12-11", "monthly_nav_price": "10.82", "monthly_date": "Kartik 2083",
             "close": "10.00", "maturity_date": "2027-11-08"}]
    path = tmp_path / "funds.json"
    company_data.refresh_list("funds", lambda: sharesansar.parse_funds(rows), TODAY, path)

    def down():
        raise httpx.ConnectError("down")

    company_data.refresh_list("funds", down, date(2027, 1, 5), path)
    company_data.refresh_list("funds", lambda: [], date(2027, 1, 5), path)
    saved = company_store.read_json(path)
    assert saved["checked"] == "2026-12-29" and saved["funds"][0]["weekly_nav"] == 10.83


def test_fund_table_is_read_in_pages_the_site_accepts():
    asked = []

    def handle(request):
        start, length = int(request.url.params["start"]), int(request.url.params["length"])
        asked.append((start, length))
        rows = [{"symbol": f"F{i}", "weekly_nav_price": "10"} for i in range(start, min(start + length, 70))]
        return httpx.Response(200, json={"recordsTotal": 70, "data": rows})

    funds = sharesansar.Client(delay=0, http=httpx.Client(transport=httpx.MockTransport(handle))).funds()
    assert len(funds) == 70 and asked == [(0, 50), (50, 50)]


def test_calendar_ignores_files_that_are_not_about_a_company(tmp_path):
    company_store.write_json(tmp_path / "accumulation.json", {"sessions": ["2026-12-29"], "shares": {}})
    company_store.write_json(tmp_path / "AAA.json", {"symbol": "AAA", "dividends": [{"book_close": "2027-01-05", "cash_pct": 5}]})

    events = company_store.upcoming(TODAY, tmp_path, tmp_path / "none.json")

    assert [e["symbol"] for e in events] == ["AAA"]
