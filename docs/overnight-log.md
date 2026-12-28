# Overnight work, branch `overnight` (nothing pushed or deployed)

## 29 December 2026
- ML baseline and stress test: see `ml-findings.md`. No model adopted.
- Accessibility: automated check (axe) of 11 pages in light and dark at phone and
  desktop widths found no violations after fixes; keyboard pass found no traps.
  Added: skip link, chart focus ring, not-found page. No lint is configured; there
  are no frontend tests. Chart drawing still needs a mouse or touch.
- Fixed four faults in the baseline test; one had produced a false +0.18%. See
  "Correction" in `ml-findings.md`.
- Site wording: model scores shown as High/Middle/Low, not percentages; no buy or
  sell advice; model picks removed from the home page; "Signals" is now "Model
  experiment" under More; track record page corrected.
- Found and fixed: the single-stock endpoint returned sentences where the site
  expected verdict codes, so stock pages could not label them. Needs a backend
  deploy to take effect.
- For the user: none of this is live. Decide whether to merge `overnight`.
