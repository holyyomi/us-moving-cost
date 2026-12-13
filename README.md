# MoveCost — US long-distance moving cost calculator (2026)

A single-page, dependency-free estimator for interstate moving costs in the United States.
Live: https://holyyomi.github.io/us-moving-cost/

## What it does

- Takes an origin state, destination state, home size, season and three add-ons.
- Returns the 2026 planning range for three methods: one-way rental truck, portable
  container (PODS-style), and full-service movers.
- Breaks each method into line items, and prices 10 fees that movers commonly add later.
- Collects nothing: no form, no email field, no phone field, no server.

## Files

| File | Purpose |
|---|---|
| `index.html` | Markup, styles, UI logic |
| `calc.js` | Pure estimation model (`window.MovingCost`) — no DOM |
| `fonts/` | Inter and Fraunces latin subsets (SIL Open Font License) |
| `og.png` | 1200×630 social card |
| `tests/run_tests.py` | Playwright QA: model anchors, responsive overflow, interactions, screenshots |
| `tests/model_check.py` | Prints raw model output for a handful of routes |

## Turning on the quote buttons

The two quote CTAs (top of the results panel and the bottom band) are placeholders until a
lead network approves the traffic source. To connect a partner, edit the `QUOTE_LINKS` object
near the top of the inline script in `index.html`:

```js
var QUOTE_LINKS = {
  primary: '',    // e.g. 'https://approved-partner.example/quote?aff=XXXX'
  secondary: ''
};
```

Fill either slot and that button becomes a normal outbound link — it already carries
`rel="nofollow sponsored"`, and it opens in a new tab with `noopener` once filled. Leave a
slot empty and the button opens the "quote comparison is being verified" dialog instead.
No other change is needed, and no personal data is ever collected on this page.

## Model assumptions (2026)

- **Distance**: state population centroids, straight-line × 1.18 road factor, rounded to 10 miles.
  Deliberately conservative for city pairs.
- **Weights**: studio 2,200 lb · 1BR 3,200 · 2BR 5,000 · 3BR 8,000 · 4BR+ 11,500.
- **Full service**: weight × per-pound rate ($0.60 ≤500 mi → $0.78 at 1,000 → $1.26 beyond 2,500),
  with a volume break above 8,000 lb; peak season +12%.
- **Container**: $1,450 delivery/pickup + $1.65/mile per first container; second container at
  0.55× base + 0.85× transport.
- **Rental truck**: one-way base + per-mile by truck size; fuel at 6–12 mpg and $3.40/gal;
  tolls $0.04/mile; hired loading help at $40/mover-hour for 80% of the crew hours, both ends.
- **Local (<50 mi)**: hourly crew rates ($140–$250/hr by crew size) + truck fee.
- Ranges: full ±12/22%, container ±10/20%, truck ±14/26%.

Every figure is a planning range, not a quote. Sources are listed on the page.

## QA

```bash
LD_LIBRARY_PATH=/workspace/.libs/usr/lib/x86_64-linux-gnu:/workspace/.syslibs/usr/lib/x86_64-linux-gnu \
  python3 tests/run_tests.py
```

Checks: 24 model assertions (distance, bands, anchors against published 2026 ranges, add-on
effects, ordering), 1440×900 and 390×844 horizontal overflow, live interactions, breakdown
line items summing to the displayed total, fee toggles, quote dialog, zero console/page errors.
Screenshots land in `/workspace/attachments/2026-12-13/`.

## Deploy

GitHub Pages from `main` branch root. No build step.
