# Pre-specified test: typical 10-day range (written 29 December 2026, before running)

Forecast how widely a price is likely to move, not which way. One run.

- **Forecast:** an 80% range for the 10-day return, as the 10th and 90th percentiles.
- **Every method** produces a volatility figure s, then the range is s times the 10th
  and 90th percentiles of (return / s), learned from earlier years only.
- **Simple methods:** standard deviation of the last 20 daily returns; EWMA (0.94);
  standard deviation of the last 250. The one with the lowest loss on 2018-2023 is
  "the baseline".
- **Model:** XGBoost predicting the log of the next 10 days' absolute return, from
  the three figures above and the features in `honest_baseline.py`. Fixed settings,
  no tuning.
- **Walk-forward** by year, with the last 11 trading days before each test year left
  out. Windows with a move no trading day allows are dropped.
- **Metric:** pinball loss at 10% and 90%, averaged per day then over days; 95%
  interval from resampling 30-day blocks. Coverage is the share of returns inside.
- **The model ships only if**, on 2024-2026, its loss minus the baseline's has an
  interval wholly below zero and its coverage is 75-85%.
- **Otherwise the baseline ships**, if its 2024-2026 coverage is 75-85%. If not,
  nothing ships.
- 2024-2026 has been looked at before for direction, though never for range.
- Wording on screen: "typical range". Never a target price.
