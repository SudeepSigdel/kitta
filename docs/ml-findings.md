# Does the model beat a simple rule? (29 December 2026)

Script: `python experiments/honest_baseline.py` and `... stress`; numbers in the
matching `.csv` files.
100 stocks, 220,608 rows, 2012 to September 2026. One model per test year, trained
only on earlier years with a 30-day gap. Choices read on 2018-2023, confirmed on
2024-2026. Costs assumed: 1% per round trip. Capital gains tax is not included,
so real results would be worse than shown.

## Answer

No model is good enough to promise anyone money. Nothing was swapped in.

"After costs" below means **compared with the average stock on the same days**,
not money made: the average stock can itself fall. Net figures average all ten
possible rebalance schedules. Brackets are 95% intervals from resampling blocks
of 30 days.

| 2024-2026 (top tenth of stocks each day) | rank skill within a day (0.5 = none) | after costs, per 10 days | across the 10 schedules |
|---|---|---|---|
| Random forest, as served | 0.494 (0.473 to 0.511) | -0.48% (-0.99 to +0.02) | -1.02 to -0.05 |
| XGBoost, as served | 0.498 (0.483 to 0.513) | -0.55% (-0.99 to -0.10) | -0.89 to -0.06 |
| XGBoost "beats the day" | 0.534 (0.510 to 0.554) | -0.43% (-0.82 to -0.13) | -0.94 to 0.00 |
| Rule: 10-day momentum | 0.479 (0.457 to 0.498) | -1.42% (-2.10 to -0.65) | -1.87 to -1.02 |
| XGBoost "beats the day", next-day fill, locked stocks skipped | 0.521 (0.501 to 0.538) | -0.49% (-0.88 to -0.19) | -1.00 to -0.13 |

- The served model types rank stocks within a day no better than chance in
  2024-2026. Their published AUC pools all days, which credits them for moves of
  the whole market.
- "Beats the day" ranks slightly better than chance in both periods, but loses
  to the average stock once trading costs are paid. In 2018-2023 its net figure
  was -0.10% (-0.48 to +0.36): not distinguishable from zero.
- Both sentiment features are zero in every row. They do nothing.
- The confidence intervals the training scripts compute resample single rows,
  which is far too narrow for overlapping, same-day-correlated outcomes.

### Correction

The first version of this file reported +0.18% after costs for "beats the day".
That came from a single rebalance schedule that happened to be the best of ten;
the average is -0.43%. It was checked against the old loop and five random seeds
(-0.41% to -0.47%). The same revision also takes each day's average from usable
rows only and screens the right days for next-day fills (10 rows are affected).

## Limits of this test

The 100 stocks are the ones in today's dataset, so companies that disappeared are
missing. Six model variants were tried; the 2024-2026 column was read for all of
them, so treat it as a check and not as a clean holdout.

## Worth trying next

Longer horizons (20 to 60 days) to shrink the cost drag, fundamentals as
features, and dropping the confidence percentages in favour of a plain ranking.

## 20 and 60 days (pre-specified, run once)

Plan: `horizon-test-plan.md`. Script: `experiments/horizon_test.py`. **Both failed.**

| XGBoost "beats the day", 2024-2026 | rank skill | after costs, per holding period |
|---|---|---|
| 20 days | 0.517 (0.492 to 0.535) | -0.66% (-1.45 to +0.08) |
| 60 days | 0.496 (0.467 to 0.524) | -1.65% (-2.97 to -0.33) |

Longer holding did not rescue the idea. No further model variants are planned on
this data; the next honest evidence would be paper trading forward.

## Rerun after the daily-limit fix (29 December 2026)

The price cleaner had assumed a 10% daily limit for all dates, so real moves of
10-15% since 20 April 2026 were "adjusted" away (58 of them). Rebuilt from raw
prices in a scratch copy and reran both tests. **The figures below replace the
2024-2026 numbers above; no conclusion changed.** CSVs in `experiments/` are from
this run. The stress test was not rerun.

| 2024-2026, 10 days | rank skill | after costs per 10 days |
|---|---|---|
| Random forest (served) | 0.49 (0.47 to 0.51) | -0.62% (-1.13 to -0.11) |
| XGBoost (served) | 0.50 (0.48 to 0.51) | -0.54% (-0.92 to -0.11) |
| XGBoost, beats the day | 0.54 (0.51 to 0.56) | -0.44% (-0.85 to -0.11) |
| 10-day momentum rule | 0.48 (0.46 to 0.50) | -1.46% (-2.16 to -0.69) |

20 days: -0.64% (-1.47 to +0.12), fail. 60 days: -1.69% (-3.17 to -0.30), fail.

The processed data committed in the repo, and the models trained on it, were
**not** regenerated: the pipeline has to be rerun from raw prices for that.

**Correction:** the interval helper had fixed its block length at 30 days, so the
20 and 60 day intervals above were too narrow, against their plan. With 60 and 180
day blocks: 20 days -0.65% (-1.37 to -0.08), 60 days -1.69% (-3.60 to -0.59). The
"locked at the circuit" screen also still used 10%; fixed. Both still fail.

## Typical 10-day range (pre-specified, run once): passed

Plan: `range-test-plan.md`. Script: `experiments/range_test.py`, on the rebuilt data.

| 2024-2026 | pinball loss | inside an 80% range |
|---|---|---|
| last 20 days | 0.0256 | 82% |
| EWMA (best simple on 2018-2023) | 0.0247 | 83% |
| last 250 days | 0.0250 | 83% |
| XGBoost | **0.0238** | 84% |

XGBoost minus EWMA: -0.00088 (-0.00154 to -0.00032). It ships. The gain is small
(under 4%), and coverage is near the top of the allowed band: the range is a
little wide. It says nothing about direction.
