import { regionOf } from "../../config/currencyRegions";
import { isHighInflation, quoteOrder } from "../../services/highInflation";

/**
 * Pure helpers for the currency rankings table: filtering, ordering and bar
 * scaling. Kept out of the component so they can be tested without rendering.
 */

/** Periods offered on the rankings, in the words the page uses. */
// The same windows as the pair page (config/periods.js), so the period a row
// is opened with always exists there.
export const RANKING_PERIODS = [
	{ days: 1, label: "24H", words: "day" },
	{ days: 7, label: "7D", words: "7 days" },
	{ days: 30, label: "30D", words: "30 days" },
	{ days: 90, label: "90D", words: "90 days" },
	{ days: 180, label: "6M", words: "6 months" },
	{ days: 365, label: "1Y", words: "year" },
];

/**
 * Ways to read the table. Each one is a filter plus a default order, never a
 * judgement: a currency that fell is not "bad" (it helps an exporter), so the
 * words describe movement only. `needs: "volatility"` asks the API for the
 * heavier window read.
 *
 * High-inflation currencies (services/highInflation.js) have a group of their
 * own. `apart: true` views leave them out unless asked, because otherwise the
 * same few fill the losing end and hide the moves that are news.
 */
export const CATEGORIES = [
	{ id: "all", label: "All currencies", sort: { key: "change", dir: "asc" } },
	{ id: "ends", label: "Top & bottom 10", apart: true, sort: { key: "change", dir: "desc" } },
	{ id: "gainers", label: "Biggest gainers", apart: true, sign: "up", sort: { key: "change", dir: "desc" } },
	{ id: "losers", label: "Biggest losers", apart: true, sign: "down", sort: { key: "change", dir: "asc" } },
	{ id: "inflation", label: "High-inflation currencies", sort: { key: "change", dir: "asc" } },
	{ id: "stable", label: "Most stable", needs: "volatility", sort: { key: "volatility", dir: "asc" } },
	{ id: "volatile", label: "Most volatile", needs: "volatility", sort: { key: "volatility", dir: "desc" } },
];

export function categoryOf(id) {
	return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

/** Columns that can be sorted, and the direction a first click sorts them. */
export const SORT_KEYS = {
	rank: "asc", // 1 first
	currency: "asc", // A to Z
	change: "desc", // largest rise first
	volatility: "desc", // most volatile first
};

/** The next sort after a click on a column header. */
export function nextSort(current, key) {
	if (current && current.key === key) {
		return { key, dir: current.dir === "asc" ? "desc" : "asc" };
	}
	return { key, dir: SORT_KEYS[key] || "asc" };
}

function compare(a, b, { key, dir }) {
	const sign = dir === "desc" ? -1 : 1;
	if (key === "currency") return sign * a.code.localeCompare(b.code);
	if (key === "volatility") {
		// Rows without a figure always sink, whichever way the column is sorted.
		const av = a.volatilityPct;
		const bv = b.volatilityPct;
		const aOk = Number.isFinite(av);
		const bOk = Number.isFinite(bv);
		if (aOk !== bOk) return aOk ? -1 : 1;
		if (aOk && av !== bv) return sign * (av - bv);
		return a.code.localeCompare(b.code);
	}
	// rank and change describe the same order (rank 1 = largest rise), so
	// sorting by rank keeps ties exactly where the API put them.
	const byRank = a.rank - b.rank;
	if (key === "rank") return sign * byRank;
	return dir === "desc" ? byRank : -byRank;
}

/**
 * Rows for a category: its filter and default order, then the visitor's
 * region, search, rise/fall filter and sort on top.
 */
export function categoryRows(rows, { category = "all", region = "all", search = "", sign = "all", sort, includeHigh = false } = {}) {
	const cat = categoryOf(category);
	const effectiveSign = cat.sign || sign;
	let out = viewRows(rows, { region, search, sort: sort || cat.sort });
	if (effectiveSign === "up") out = out.filter((r) => r.changePct > 0);
	if (effectiveSign === "down") out = out.filter((r) => r.changePct < 0);
	if (cat.id === "inflation") out = out.filter((r) => isHighInflation(r.code));
	if (cat.apart && !includeHigh) out = out.filter((r) => !isHighInflation(r.code));
	if (cat.needs === "volatility") out = out.filter((r) => Number.isFinite(r.volatilityPct));
	return out;
}

/**
 * The two ends of the ranking: the 10 that rose most and the 10 that fell
 * most, after region and search. A currency only appears on the side its move
 * belongs to, so a flat market never lists a faller as a "gainer".
 * High-inflation currencies are left out unless `includeHigh`.
 */
export function rankingEnds(rows, { region = "all", search = "", n = 10, includeHigh = false } = {}) {
	const all = viewRows(rows, { region, search, sort: { key: "change", dir: "desc" } }).filter(
		(r) => includeHigh || !isHighInflation(r.code)
	);
	return {
		top: all.filter((r) => r.changePct > 0).slice(0, n),
		bottom: all.filter((r) => r.changePct < 0).reverse().slice(0, n),
		total: all.length,
	};
}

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
 * @param {object} filters  { region: "all" | id, search: string,
 *                           order: "weakest" | "strongest" (older callers),
 *                           sort: { key, dir } (wins over order) }
 */
export function viewRows(rows, { region = "all", search = "", order = "weakest", sort } = {}) {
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
	const by = sort || { key: "change", dir: order === "strongest" ? "desc" : "asc" };
	out.sort((a, b) => compare(a, b, by));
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

/** "41.24%" for a volatility figure, "—" when there is none. */
export function fmtVol(volatilityPct) {
	if (!Number.isFinite(volatilityPct)) return "—";
	const digits = volatilityPct >= 100 ? 0 : 1;
	return `${volatilityPct.toLocaleString("en-US", {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	})}%`;
}

/**
 * The pair page for a row, quoted currency-first (1 NGN in USD) so the chart
 * moves the same way as the ranking: a currency that gained shows a rising
 * line. The exception is a high-inflation currency, which goes second as it does
 * wherever the app picks the order (1 USD = 1,384 NGN), so its fall shows there as the other rising.
 * The period goes with it.
 */
export function rowHref(code, base, days) {
	const pair = quoteOrder(code, base);
	return `#/pair/${pair.base}-${pair.quote}${days ? `/${days}` : ""}`;
}

/** Rows-per-page choices for the full table. */
export const PAGE_SIZES = [25, 50, 100];

/**
 * One page of rows. `page` is 1-based and clamped, so a filter that shrinks
 * the list never leaves the visitor on an empty page 7.
 */
export function paginate(rows, page = 1, size = PAGE_SIZES[0]) {
	const list = rows || [];
	const pages = Math.max(1, Math.ceil(list.length / size));
	const current = Math.min(Math.max(1, page), pages);
	const start = (current - 1) * size;
	const pageRows = list.slice(start, start + size);
	return {
		rows: pageRows,
		page: current,
		pages,
		from: list.length ? start + 1 : 0,
		to: start + pageRows.length,
		total: list.length,
	};
}

/**
 * Page buttons to show: always the first and last, the current one and its
 * neighbours, with "…" for the rest. [1, "…", 4, 5, 6, "…", 7]
 */
export function pageList(page, pages) {
	const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
	const sorted = [...keep].sort((a, b) => a - b);
	const out = [];
	sorted.forEach((n, i) => {
		if (i > 0 && n - sorted[i - 1] > 1) out.push("…");
		out.push(n);
	});
	return out;
}
