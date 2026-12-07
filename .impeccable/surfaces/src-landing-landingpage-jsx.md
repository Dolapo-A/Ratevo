---
version: 1
slug: "src-landing-landingpage-jsx"
primary_target: "src/landing/LandingPage.jsx"
related_targets: ["src/landing/entry-server.js","index.html"]
---

# Landing page (/)

Mode: Persuade. Scope: the public landing page at "/", prerendered to static HTML; the converter app lives at "/app/". Extends the incumbent Ratevo world (see src-app-jsx brief). Code-led (no image generation on this machine). Run unattended from the coordinator's brief; the owner was not asked the design questions directly.

Audience: people checking a rate, often USD/GBP/EUR to NGN, arriving from search or a shared link. Job: understand what Ratevo shows beyond a converter, then open a pair. Action: the "Check a pair" form (from/to) that opens /app/#/pair/XXX-YYY, plus "Open Ratevo".

Proof: the app's real components (PairHero, PairInsight, FullPicture, WhatChanged, AnomalyList, MissingDays, RankingsTable, PairRowView) fed by a stored snapshot of real API figures (src/landing/data/snapshot.json, refreshed at build), each block labelled "Rates as of <date>". No invented numbers, users, testimonials or press. (Owner, 2026-12-06: use components with set data that can be edited, not examples.)

Constraints: plain words, no em dashes, no developer/API section, not financial advice, ExchangeRate-API credit, no AdSense on this page.

Unresolved: live domain (SITE_URL); developer section scope; whether the closing CTA should be a measured-deep band rather than the slate-900 panel (finish review note).

## Direction contract

THESIS: Ratevo answers the questions a person has about a rate, measured first and explained second. Refuses the converter landing of headline, three icon cards and a feature grid.
OWN-WORLD: Incumbent: Funnel Display at large display scale, slate-50 ground, white 20px cards with soft offset shadow, measured deep blue for figures, light AI blue for explanation, amber for caveats, green/red direction with arrows and words, one full-bleed measured-deep band.
STORY: The visitor sees a pair explained, traces each phrase back to its figure, meets each question Ratevo answers, learns how it works and what it will not do, then checks their own pair.
FIRST VIEWPORT: Top: h1 at display scale on the left; two-line subline and "Open Ratevo" / "See how it works" on the right (h1 and subline pinned by the coordinator's original brief of 2026-12-06). Below: as-of tag, then the app's real PairHero for USD to NGN with the "Check a pair" form in its converter column, then the real AI summary card with its measured figures marked.
FORM: question-led scroll, dealt position 6 of 7; kept from position 5: one day's rate as the how-it-works track; kept from position 4: a rate board as the rankings teaser. Raises: screenprint overlap (two registered layers, every mix named) becomes the figure/phrase trace; provenance ribbon (gaps stay visible) becomes missing days drawn as gaps; type specimen (hierarchy by scale contrast alone) sets the display scale. seed:5990255dd6fb087a
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
