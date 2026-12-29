from app.market import company_store


def test_latest_dividend_of_the_two_newest_years(tmp_path):
    def company(symbol, rows):
        company_store.write_json(tmp_path / f"{symbol}.json", {"symbol": symbol, "dividends": rows, "profile": {"face_value": 100}})

    company("NEW", [{"fiscal_year": "2081/2082", "cash_pct": 5}, {"fiscal_year": "2082/2083", "cash_pct": 10.8}])
    company("LAST", [{"fiscal_year": "2081/2082", "bonus_pct": 4}])
    company("STALE", [{"fiscal_year": "2078/2079", "cash_pct": 30}])
    company("NONE", [{"fiscal_year": "2082/2083", "cash_pct": 0, "bonus_pct": 0}])
    company_store.write_json(tmp_path / "brokers.json", {"symbols": {}})

    found = {d["symbol"]: d for d in company_store.latest_dividends(tmp_path)}

    assert set(found) == {"NEW", "LAST"}
    assert found["NEW"]["cash_pct"] == 10.8 and found["NEW"]["face_value"] == 100


def test_names_come_from_the_list_and_newer_profiles(tmp_path):
    listed = tmp_path / "names.csv"
    listed.write_text("symbol,company_name\nOLD,Old Name Limited\nKEPT,Kept Limited\n", encoding="utf-8")
    company_store.write_json(tmp_path / "companies" / "OLD.json", {"symbol": "OLD", "profile": {"name": "New Name Limited"}})

    found = company_store.names(tmp_path / "companies", listed)

    assert found["OLD"] == "New Name Limited" and found["KEPT"] == "Kept Limited"
