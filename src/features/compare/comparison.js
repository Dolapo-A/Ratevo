/**
 * Pair comparison (backlog item 14): several pairs on one chart.
 *
 * Raw rates can't share an axis. USD→NGN sits near 1,400 and EUR→GBP near
 * 0.85, so on one scale the second line is flat at the bottom whatever it did.
 * Each series is therefore rebased to a common starting point:
 *
 *   change  % change since the baseline  (baseline = 0%)
 *   index   rate ÷ baseline rate × 100   (baseline = 100)
 *
 * Both read the same way: a rising line means 1 unit of the pair's base buys
 * more of its quote than it did on the baseline date.
 *
 * Rules (the API's docs/methodology.md §9):
 *   - One baseline for every series: the first date in the window on which
 *     every pair has an observation. Rebasing each line on its own first day
 *     would compare different periods.
 *   - Missing days stay missing (null), never filled in or interpolated. The
 *     chart may join the days either side, as the Today chart does, but each
 *     run of missing days is returned in `gaps` so it can be shaded and is
 *     never read as a smooth move.
 *   - The baseline date and period are returned so the page can print them.
 *
 * Pure functions only: the rates come from /api/history untouched.
 */

const DAY_MS = 86_400_000;

function day(value) {
	return String(value ?? "").slice(0, 10);
}

function addDays(iso, n) {
	return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

function daysBetween(a, b) {
	return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

/** "USD-NGN" */
export function seriesKey(pair) {
	return `${pair.base}-${pair.quote}`;
}

/**
 * How far the common baseline may sit after the window's first date before the
 * page says so. Same tolerance as the engine's start point: max(3 days, 10% of N).
 */
export function baselineTolerance(days) {
	return Math.max(3, Math.round(days * 0.1));
}

/**
 * @param {Array<{base: string, quote: string, data: Array<{date: string, value: number}>, window?: {from: string, to: string}}>} inputs
 * @param {object} options
 * @param {"change"|"index"} [options.mode]
 * @param {number} [options.days]  the period asked for, for the tolerance note
 * @returns {{
 *   baseline: string|null, end: string|null, windowFrom: string|null,
 *   baselineShifted: boolean, mode: string,
 *   points: Array<object>,
 *   series: Array<{key, base, quote, startRate, endRate, endValue, recorded, expected}>
 * }}
 */
export function buildComparison(inputs, { mode = "change", days } = {}) {
	const empty = {
		baseline: null,
		end: null,
		windowFrom: null,
		baselineShifted: false,
		mode,
		points: [],
		series: [],
		gaps: [],
	};
	const usable = (inputs || []).filter((s) => Array.isArray(s?.data) && s.data.length > 0);
	if (usable.length === 0) return empty;

	const maps = usable.map((s) => {
		const m = new Map();
		for (const p of s.data) {
			const v = Number(p?.value);
			if (Number.isFinite(v) && v > 0) m.set(day(p.date), v);
		}
		return m;
	});

	const windowFrom =
		usable
			.map((s) => s.window?.from)
			.filter(Boolean)
			.sort()
			.pop() || null;

	// Every date any series has, ascending, from the window start.
	const allDates = [...new Set(maps.flatMap((m) => [...m.keys()]))]
		.filter((d) => !windowFrom || d >= windowFrom)
		.sort();
	const baseline = allDates.find((d) => maps.every((m) => m.has(d))) || null;
	if (!baseline) return { ...empty, windowFrom };

	const end = allDates[allDates.length - 1];
	const starts = maps.map((m) => m.get(baseline));
	const rebase = (v, v0) => (mode === "index" ? (v / v0) * 100 : (v / v0 - 1) * 100);

	const points = [];
	for (let d = baseline; d <= end; d = addDays(d, 1)) {
		const point = { date: d };
		usable.forEach((s, i) => {
			const v = maps[i].get(d);
			point[seriesKey(s)] = v === undefined ? null : rebase(v, starts[i]);
		});
		points.push(point);
	}

	const series = usable.map((s, i) => {
		const key = seriesKey(s);
		let last = null;
		for (let j = points.length - 1; j >= 0; j--) {
			if (points[j][key] !== null) {
				last = points[j];
				break;
			}
		}
		const recorded = [...maps[i].keys()].filter((d) => d >= baseline && d <= end).length;
		return {
			key,
			base: s.base,
			quote: s.quote,
			startRate: starts[i],
			endRate: last ? maps[i].get(last.date) : null,
			endDate: last ? last.date : null,
			endValue: last ? last[key] : null,
			recorded,
			expected: daysBetween(baseline, end) + 1,
		};
	});

	// Runs of dates where at least one pair has no rate.
	const gaps = [];
	let open = null;
	for (const point of points) {
		const missing = usable.some((u) => point[seriesKey(u)] === null);
		if (missing && !open) open = { from: point.date, to: point.date };
		else if (missing) open.to = point.date;
		else if (open) {
			gaps.push(open);
			open = null;
		}
	}
	if (open) gaps.push(open);
	// A one-day gap has no width on a date axis, so each shaded band runs from
	// the recorded day before the gap to the recorded day after it.
	for (const g of gaps) {
		const i = points.findIndex((p) => p.date === g.from);
		const j = points.findIndex((p) => p.date === g.to);
		g.shadeFrom = points[Math.max(0, i - 1)].date;
		g.shadeTo = points[Math.min(points.length - 1, j + 1)].date;
	}

	const baselineShifted =
		Boolean(windowFrom) &&
		Number.isFinite(days) &&
		daysBetween(windowFrom, baseline) > baselineTolerance(days);

	return { baseline, end, windowFrom, baselineShifted, mode, points, series, gaps };
}

/** "+3.10%" / "−1.20%" for change mode, "103.10" for index mode. */
export function fmtValue(value, mode) {
	if (!Number.isFinite(value)) return "—";
	if (mode === "index") {
		return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	}
	const sign = value > 0 ? "+" : value < 0 ? "−" : "";
	return `${sign}${Math.abs(value).toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	})}%`;
}

/**
 * The pairs a visitor starts with: their saved pairs (up to `max`), topped up
 * with sensible defaults so there are always two lines to compare.
 */
export function startingPairs(saved, max = 4) {
	const out = [];
	const seen = new Set();
	const push = (p) => {
		const k = seriesKey(p);
		if (seen.has(k) || out.length >= max) return;
		seen.add(k);
		out.push({ base: p.base, quote: p.quote });
	};
	(saved || []).slice(0, max).forEach(push);
	if (out.length < 2) [{ base: "USD", quote: "EUR" }, { base: "USD", quote: "GBP" }].forEach(push);
	return out.slice(0, Math.max(2, Math.min(out.length, max)));
}

/** `#/compare/USD-NGN,EUR-NGN/90` */
export function compareHref(pairs, days) {
	const list = pairs.map(seriesKey).join(",");
	return `#/compare${list ? `/${list}` : ""}${days ? `/${days}` : ""}`;
}
