import { regionOf } from "../../config/currencyRegions";

/**
 * Pure helpers for the currency rankings table: filtering, ordering and bar
 * scaling. Kept out of the component so they can be tested without rendering.
 */

/** Periods offered on the rankings, in the words the page uses. */
export const RANKING_PERIODS = [
	{ days: 7, label: "7D", words: "7 days" },
	{ days: 30, label: "30D", words: "30 days" },
	{ days: 90, label: "90D", words: "90 days" },
	{ days: 365, label: "1Y", words: "year" },
];

/**
 * A move this large is almost never ordinary trading. It usually means very
 * high inflation, or a currency being redenominated (zeros knocked off), which
 * the daily snapshot records as a jump.
 */
export const EXTREME_MOVE_PCT = 50;

export function isExtreme(changePct) {
	return Number.isFinite(changePct) && Math.abs(changePct) >= EXTREME_MOVE_PCT;
}

/**
 * The rows to show, after filters and ordering.
 *
 * @param {Array} rows      API rows, strongest first
 * @param {object} filters  { region: "all" | id, search: string, order: "weakest" | "strongest" }
 */
export function viewRows(rows, { region = "all", search = "", order = "weakest" } = {}) {
	const query = search.trim().toLowerCase();

	// The comparison currency has no change against itself, so it is left out,
	// and ranks are renumbered without it: with 160 rows the last is 160, not 161.
	const ranked = (rows || [])
		.filter((row) => !row.isBase && row.changePct !== null && row.changePct !== undefined)
		.sort((a, b) => a.rank - b.rank)
		.map((row, i) => ({ ...row, rank: i + 1 }));

	const out = ranked.filter((row) => {
		if (region !== "all" && regionOf(row.code) !== region) return false;
		if (!query) return true;
		return (
			row.code.toLowerCase().includes(query) ||
			String(row.name || "").toLowerCase().includes(query)
		);
	});

	// Rank 1 is the strongest, so ordering by rank keeps ties exactly where the
	// API put them.
	out.sort((a, b) => (order === "strongest" ? a.rank - b.rank : b.rank - a.rank));
	return out;
}

/**
 * The size of change that fills half the bar track.
 *
 * Scaled to the biggest ordinary move in the table rather than the biggest
 * move outright, so one redenomination at +9,000% does not shrink every other
 * bar to nothing. Extreme rows simply fill their side.
 */
export function barScale(rows) {
	let max = 0;
	for (const row of rows || []) {
		const v = Math.abs(row.changePct);
		if (Number.isFinite(v) && v < EXTREME_MOVE_PCT && v > max) max = v;
	}
	return Math.max(max, 0.5);
}

/** Bar width as a percentage of one half of the track (0 to 100). */
export function barWidth(changePct, scale) {
	if (!Number.isFinite(changePct) || !scale) return 0;
	return Math.min(100, (Math.abs(changePct) / scale) * 100);
}

/** "+4.96%" / "−11.49%" / "0.00%" */
export function fmtChange(changePct) {
	if (!Number.isFinite(changePct)) return "—";
	const sign = changePct > 0 ? "+" : changePct < 0 ? "−" : "";
	const abs = Math.abs(changePct);
	const digits = abs >= 100 ? 0 : 2;
	return `${sign}${abs.toLocaleString("en-US", {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	})}%`;
}

/** The middle change across every currency except the comparison one. */
export function medianChange(rows) {
	const values = (rows || [])
		.filter((r) => !r.isBase && Number.isFinite(r.changePct))
		.map((r) => r.changePct)
		.sort((a, b) => a - b);
	if (!values.length) return null;
	const mid = Math.floor(values.length / 2);
	return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}
