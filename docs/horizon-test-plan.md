# Pre-specified test at 20 and 60 days (written 29 December 2026, before running)

One model, two horizons, one run each. No tuning, and no second attempt.

- **Model:** XGBoost "beats the day" with the same parameters, ranked features and
  seed as `experiments/honest_baseline.py`.
- **Target:** the stock's return over H days is above that day's average.
- **Training:** earlier years only, leaving out the last H + 1 trading days before
  each test year so no training outcome reaches into it.
- **Fill:** bought at the next day's close; stocks locked at the upper circuit are
  skipped; windows containing an impossible daily move are dropped.
- **Metric:** top tenth against the average stock, minus 1% per replaced name,
  averaged over all H rebalance schedules. Intervals resample blocks of 3H days.
- **Pass, for a horizon, only if all hold:**
  1. 2024-2026 net: lower 95% bound above 0.
  2. 2024-2026 ranking skill within a day: lower bound above 0.5.
  3. 2018-2023 net: above 0.
  4. 2024-2026 net: above the rule "buy what rose over the last H days".
- **Meaning of a pass:** a hypothesis to paper-trade forward. 2024-2026 has been
  looked at before, so it is not proof, and two horizons were tried.
