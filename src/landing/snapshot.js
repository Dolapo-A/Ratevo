import stored from "./data/snapshot.json";

/**
 * The real numbers the landing page shows, stored in data/snapshot.json.
 *
 * They are refreshed from the live API by `npm run landing:snapshot`, and at the
 * start of every `npm run build` (scripts/landing-snapshot.mjs, where the list
 * of pairs lives). If a refresh fails, the last good file stays, so the page
 * always has real figures. The page shows them without a date (src/landing/dateless.js). The file can also be
 * edited by hand.
 */
export const SNAPSHOT = stored;

export const pairKey = (p) => `${p.base}-${p.quote}`;

/** The stored pair for base/quote, or null when the snapshot doesn't have it. */
export function findPair(snapshot, base, quote) {
	return snapshot.pairs.find((p) => p.base === base && p.quote === quote) ?? null;
}

/**
 * The chart's history for a window, cut from the stored 90 days. Uses the
 * same convention as /api/history: every point on or after asOf minus `days`.
 */
export function sliceHistory(history, days, asOf) {
	const data = history?.data ?? [];
	if (!asOf) return data;
	const end = new Date(`${asOf}T00:00:00Z`);
	end.setUTCDate(end.getUTCDate() - days);
	const from = end.toISOString().slice(0, 10);
	return data.filter((d) => String(d.date).slice(0, 10) >= from);
}

/** Every currency the snapshot knows a name for, from the rankings. */
export function currencyNames(snapshot) {
	return Object.fromEntries((snapshot.rankings?.rows ?? []).map((r) => [r.code, r.name]));
}
