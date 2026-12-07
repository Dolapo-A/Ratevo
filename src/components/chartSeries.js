/**
 * The chart's series, with missing days made visible (backlog item 7).
 *
 * /api/history returns only the days that have a rate. Plotted as they are,
 * a missing day disappears: the line joins the days either side, and a jump
 * across a three-day gap looks like a one-day move. Here every calendar date
 * between the first and last observation gets a point. A date without a rate
 * gets `value: null`, so the line breaks there, and each run of missing dates
 * becomes a gap the chart shades and the key counts.
 *
 * Dates are UTC calendar dates (YYYY-MM-DD), the same convention as the API's
 * canonical window (docs/methodology.md).
 *
 * Each point also carries:
 *   dayChangePct  change from the previous recorded rate, for the tooltip
 *   afterGap      true when that previous rate is more than a day earlier
 *   anomaly       the engine's unusual-day record for that date, if any
 *   isolated      a recorded day with missing days on both sides (no line)
 */

const DAY_MS = 86_400_000;

function toDay(value) {
	return String(value ?? "").slice(0, 10);
}

function dayNumber(day) {
	const t = Date.parse(`${day}T00:00:00Z`);
	return Number.isFinite(t) ? Math.round(t / DAY_MS) : null;
}

function dayFromNumber(n) {
	return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function buildChartSeries(data, anomalies = []) {
	const empty = { points: [], gaps: [], missingCount: 0 };
	if (!Array.isArray(data) || data.length === 0) return empty;

	const byDay = new Map(
		(anomalies || []).filter((a) => typeof a?.date === "string").map((a) => [a.date.slice(0, 10), a])
	);

	const observed = data
		.map((d) => ({ day: toDay(d.date), n: dayNumber(toDay(d.date)), value: Number(d.value) }))
		.filter((d) => d.n !== null && Number.isFinite(d.value))
		.sort((a, b) => a.n - b.n);
	if (observed.length === 0) return empty;

	const points = [];
	const gaps = [];
	let missingCount = 0;

	observed.forEach((obs, i) => {
		const prev = observed[i - 1];
		if (prev) {
			if (obs.n === prev.n) return; // a duplicate date: keep the first
			const missingHere = obs.n - prev.n - 1;
			if (missingHere > 0) {
				for (let k = prev.n + 1; k < obs.n; k += 1) {
					points.push({ day: dayFromNumber(k), value: null, missing: true });
				}
				// Shade from the last rate before the gap to the first after it, which
				// is exactly the stretch where the line is broken.
				gaps.push({ from: prev.day, to: obs.day, days: missingHere });
				missingCount += missingHere;
			}
		}
		points.push({
			day: obs.day,
			value: obs.value,
			missing: false,
			dayChangePct: prev && prev.value ? ((obs.value - prev.value) / prev.value) * 100 : null,
			afterGap: Boolean(prev) && obs.n - prev.n > 1,
			anomaly: byDay.get(obs.day) ?? null,
		});
	});

	// A recorded day with no recorded neighbour draws no line, so flag it.
	points.forEach((p, i) => {
		if (p.missing) return;
		const before = points[i - 1];
		const after = points[i + 1];
		p.isolated = (!before || before.missing) && (!after || after.missing) && points.length > 1;
	});

	return { points, gaps, missingCount };
}
