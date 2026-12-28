"""The model has not beaten chance, so nothing it says may read as advice."""

import pytest

from app.services.signal_service import SignalService

CASES = [(0.7, 0.1), (0.6, 0.1), (0.3, 0.7), (0.3, 0.6), (0.5, 0.2), (0.2, None)]
ADVICE = ("consider buying", "consider selling", "good time", "stop-loss", "take profit", "taking some profits", "buy now")


@pytest.mark.parametrize("buy,sell", CASES)
def test_verdict_is_a_code_and_the_text_gives_no_advice(buy, sell):
    verdict, _, description = SignalService.get_verdict(SignalService.__new__(SignalService), buy, sell)
    assert verdict == SignalService.verdict_code(buy, sell)
    assert not any(phrase in description.lower() for phrase in ADVICE)
    assert "did not reliably beat chance" in description
