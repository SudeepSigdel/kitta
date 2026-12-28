# Does the model beat a simple rule? (29 December 2026)

Script: `python experiments/honest_baseline.py` and `... stress`.
100 stocks, 220,608 rows, 2012 to September 2026. One model per test year, trained
only on earlier years with a 30-day gap. Choices read on 2018-2023, confirmed on
2024-2026. Costs assumed: 1% per round trip. Capital gains tax is not included,
so real results would be worse than shown.

## Answer

No model is good enough to promise anyone money. Nothing was swapped in.

| 2024-2026, top tenth of stocks each day | rank skill within a day (0.5 = none) | after costs, per 10 days |
|---|---|---|
| Served model (random forest), same-day price | 0.494 | -0.22% |
| Best candidate (XGBoost "beats the day"), same-day price | 0.536 | +0.18% |
| Best candidate, bought next day | 0.526 | +0.12% |
| Best candidate, next day, locked-circuit stocks skipped | 0.525 | -0.29% |

- The served models' published AUC pools all days together, which credits them
  for moves of the whole market. Within a single day they rank stocks no better
  than chance in 2024-2026.
- The candidate that ranks stocks against each other is a real, small improvement
  in ranking (above the momentum and reversal rules in both periods), but the
  money disappears under realistic buying.
- Both sentiment features are zero in every row. They do nothing.
- The confidence intervals on the Model Trust page resampled single rows. Outcomes
  overlap for 10 days and move together across stocks, so those intervals were far
  too narrow.

## Limits of this test

The 100 stocks are the ones in today's dataset, so companies that disappeared are
missing. Six model variants were tried; the 2024-2026 column was read for all of
them, so treat it as a check and not as a clean holdout.

## Worth trying next

Longer horizons (20 to 60 days) to shrink the cost drag, fundamentals as
features, and dropping the confidence percentages in favour of a plain ranking.
