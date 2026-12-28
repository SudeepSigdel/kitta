"""The same cases are run against the site's TypeScript (frontend/src/lib/nepseMath.test.ts)."""

import json
from pathlib import Path

import pytest

from app.trading import fees

CASES = json.loads((Path(__file__).parent / "fixtures" / "fee_cases.json").read_text())


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_sale(case):
    sale = fees.sell_proceeds(case["price"], case["qty"], case["wacc"], case["days"], (case["short"], case["long"]))
    assert sale.broker_commission == pytest.approx(case["broker"], abs=0.02)
    assert sale.sebon_fee == pytest.approx(case["sebon"], abs=0.02)
    assert sale.capital_gains_tax == pytest.approx(case["tax"], abs=0.02)
    assert sale.net_amount == pytest.approx(case["received"], abs=0.02)
