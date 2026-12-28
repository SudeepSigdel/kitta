import pandas as pd

from automation.range_log import log_forecasts, score_forecasts


class Fixed:
    def for_history(self, history):
        close = float(history["Close"].iloc[-1])
        return {"as_of": f"{history['Date'].iloc[-1]:%Y-%m-%d}", "days": 10, "close": close,
                "low": close * 0.95, "high": close * 1.05}


def prices(closes, symbol="AAA"):
    return pd.DataFrame({"Symbol": symbol, "Date": pd.bdate_range("2026-05-04", periods=len(closes)), "Close": closes})


def test_a_forecast_is_logged_once_and_scored_after_ten_sessions(tmp_path):
    start = prices([100.0] * 5)
    assert log_forecasts(start, Fixed(), tmp_path) == 1
    assert log_forecasts(start, Fixed(), tmp_path) == 0
    assert score_forecasts(prices([100.0] * 14), tmp_path).empty  # nine sessions on
    scores = score_forecasts(prices([100.0] * 14 + [104.0]), tmp_path)
    assert scores["inside"].tolist() == [True]


def test_a_later_adjustment_does_not_change_the_score(tmp_path):
    log_forecasts(prices([100.0] * 5), Fixed(), tmp_path)
    halved = prices([50.0] * 14 + [56.0])  # the whole series rescaled, then +12%
    assert score_forecasts(halved, tmp_path)["inside"].tolist() == [False]


def test_an_adjustment_inside_the_window_is_left_out(tmp_path):
    log_forecasts(prices([100.0] * 5), Fixed(), tmp_path)
    assert score_forecasts(prices([100.0] * 9 + [60.0] * 6), tmp_path).empty
