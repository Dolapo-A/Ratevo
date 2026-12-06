---
version: 1
slug: "src-app-jsx"
primary_target: "src/App.jsx"
related_targets: []
---

# Today (app shell + pair view)

Mode: Operate. Scope: the whole app shell (Today, Rankings, Alerts), the "Your currencies" sidebar, and the pair view. Extends the incumbent Ratevo world (Funnel Display, slate neutrals, measured/ai/possible register colours); approved mockup: https://claude.ai/artifact/GyKp1WwcpZmhWHH2tyF27c. Current-design review: https://claude.ai/artifact/G5vRhFSo9HdELRHjy7v5CV.

Task: a returning visitor sees what changed in their pairs and what today's rate means for their money, then converts, digs into detail, or sets an alert. Every current feature stays reachable (score, parts, trend, momentum, swings, range, all windows, month vs month, unusual days, coverage).

Constraints: daily mid-market data; information only; plain language; saved pairs on device; no accounts; alerts/brief/email need backend later.

Unresolved: developer/technical section scope; alert delivery.

## Direction contract

THESIS: Ratevo is a daily check, not a one-off lookup. It refuses the converter-first long scroll that restates one fact five times.
OWN-WORLD: Incumbent world kept: Funnel Display, slate-50 ground, white 16px cards with soft offset shadow, measured blue for figures, light AI blue for interpretation, amber for caveats, green/orange-red direction with arrows and words.
STORY: The visitor sees their pairs and what changed since last time, picks one, reads the rate in money terms, then the full picture, and leaves with an answer or an alert.
FIRST VIEWPORT: Desktop: top bar (logo, Today/Rankings/Alerts, search, data date), brief strip, left "Your currencies" list (rate, 30-day change, sparkline, score), right pair hero (large rate, score pill, range bar, quick convert). Phone: Today list first, bottom tab bar.
FORM: master-detail dashboard, 1 of 1, seed: none (unavailable)
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
