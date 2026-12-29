from app.market import floorsheet


def trade(contract, buyer, seller, quantity, symbol="NABIL"):
    return {"contractId": contract, "stockSymbol": symbol, "buyerMemberId": buyer, "sellerMemberId": seller,
            "contractQuantity": quantity}


def test_buying_and_selling_net_out_across_sessions(tmp_path):
    floorsheet.save([trade(1, 58, 44, 100), trade(2, 58, 45, 50)], "2026-12-28", tmp_path)
    floorsheet.save([trade(3, 44, 58, 30)], "2026-12-29", tmp_path)

    result = floorsheet.accumulation(tmp_path)
    nabil = result["shares"]["NABIL"]

    assert result["sessions"] == ["2026-12-28", "2026-12-29"]
    assert nabil["quantity"] == 180
    assert [(r["broker"], r["quantity"]) for r in nabil["buyers"]] == [("58", 120.0)]
    assert [(r["broker"], r["quantity"]) for r in nabil["sellers"]] == [("44", 70.0), ("45", 50.0)]
    assert round(nabil["sold_by_three"], 4) == 0.6667


def test_only_the_latest_sessions_count(tmp_path):
    for day in range(10, 14):
        floorsheet.save([trade(day, 1, 2, 10)], f"2026-12-{day}", tmp_path)
    assert floorsheet.accumulation(tmp_path, window=2)["sessions"] == ["2026-12-12", "2026-12-13"]
    assert floorsheet.accumulation(tmp_path / "none") is None
