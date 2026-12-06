# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Anyone who wants to check exchange rates.** The core audience. People look up a rate, convert an amount, and want to know whether today's rate is high or low for them. A large share move money between the naira and the US dollar, British pound or euro: people paid in foreign currency, families sending money home, travellers and small importers. They are not the only audience.
- **Technical users and developers (planned).** A dedicated section for people who want the underlying data, methods and API. Not built yet; its scope is undecided.

## Product Purpose

Ratevo converts between 161 currencies and explains where today's rate stands: how it compares with recent weeks, which way it is heading, how much it usually moves, and whether anything unusual happened. Success is a person who checks Ratevo regularly because it tells them, in seconds and in plain words, what changed and what it means for their money.

## Positioning

Data and analytics establish what happened; AI explains what it means. Ratevo calculates every figure itself (range, trend, momentum, swings, unusual days, the Ratevo score) and the AI only puts those measured facts into plain words. It is open about gaps in its data. It never moves money and never tells anyone to buy, sell or wait.

## Operating Context

- Rates are mid-market rates from ExchangeRate-API, recorded once a day. They are not live.
- Visitors arrive mostly on the converter, often from search, and increasingly return to check pairs they care about.
- Desktop and phone both matter; phone use is common.

## Capabilities and Constraints

- Web app: React 18 + Vite + Tailwind, React Query, Recharts, deployed on Vercel. Backend API is a separate repository (currency-exchange-api) on Vercel with Supabase.
- Existing capabilities: converter, rate card with range, direction, swings and Ratevo score, AI pair summary (`/api/insights`), rate chart with six periods, this month vs the month before, unusual days, data coverage and missing days, currency rankings.
- Features are released behind flags in `src/config/features.js`.
- Information only: every view carries a "not financial advice" note and the mid-market caveat.
- Saved pairs are kept on the device. No user accounts for now.
- Alerts, emails and a morning brief need backend work that does not exist yet.
- Data licence: the free ExchangeRate-API plan limits redistribution; a public or paid product likely needs a commercial plan.
- Open: scope of the technical/developer section.

## Brand Commitments

- Name: Ratevo.
- Voice: plain, non-technical language. Say what a number means in money and which currency gained, not jargon like "annualised" or "band".
- Smooth, purposeful animation that respects reduced-motion settings.
- Credit ExchangeRate-API wherever rates are shown.

## Evidence on Hand

- Real rate history from 5 Dec 2025, with known missing days.
- No testimonials, user counts or press. Do not invent any.

## Product Principles

1. Measured facts first, explanation second. AI never states a number the engine did not calculate.
2. Say it once, in the place it belongs. No fact repeated across the page.
3. Frame in money and in the reader's direction: what their currency now buys.
4. Be honest about what the data cannot show.
5. Give people a reason to come back: their own pairs and what changed since they last looked.

## Accessibility & Inclusion

- Keyboard-reachable controls with labels, focus returned after dialogs, reduced motion honoured.
- Text contrast at WCAG AA or better; avoid tiny light-grey text.
