/**
 * The shape the landing page needs from its stored snapshot
 * (src/landing/data/snapshot.json):
 *
 *   { asOf, base, period, historyDays, fetchedAt, source,
 *     pairs: [{ base, quote, analytics, insight, history }],
 *     rankings }
 *
 * Shared by the refresh script (scripts/landing-snapshot.mjs) and the tests,
 * so a bad API response can never replace a good stored file. Plain
 * JavaScript with no imports, so Node can run it directly.
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isCode = (v) => typeof v === "string" && /^[A-Z]{3}$/.test(v);

/** Problems with one stored pair, as readable strings. An empty list means usable. */
export function pairProblems(p) {
	if (!p || typeof p !== "object") return ["pair is not an object"];
	const label = `${p.base}-${p.quote}`;
	const out = [];
	const a = p.analytics;
	if (!isCode(p.base) || !isCode(p.quote) || p.base === p.quote) out.push(`${label}: base/quote are not two different currency codes`);
	if (!a || typeof a !== "object") return [...out, `${label}: analytics is missing`];
	if (a.base !== p.base || a.quote !== p.quote) out.push(`${label}: analytics is for a different pair`);
	if (!isNum(a.currentRate)) out.push(`${label}: currentRate is not a number`);
	if (!a.range || !isNum(a.range.low) || !isNum(a.range.high)) out.push(`${label}: range is incomplete`);
	if (!a.coverage || !isDate(a.coverage.last)) out.push(`${label}: coverage.last is not a date`);
	if (!a.change || typeof a.change !== "object") out.push(`${label}: change is missing`);
	const data = p.history?.data;
	if (!Array.isArray(data) || data.length < 2 || !data.every((d) => isDate(String(d.date).slice(0, 10)) && isNum(d.value))) {
		out.push(`${label}: history.data is missing or has a bad point`);
	}
	// The AI summary is optional: a pair without one shows the app's own
	// "not available right now" card. If it is there, it must be text.
	if (p.insight?.insight && typeof p.insight.insight.summary !== "string") out.push(`${label}: insight.summary is not text`);
	return out;
}

/**
 * Only the pairs whose latest rate is from `date`, the day the rankings end on.
 * An AI summary written from another day's rates is dropped from its pair.
 */
export function onOneDate(pairs, date) {
	return (pairs || [])
		.filter((p) => p?.analytics?.coverage?.last === date)
		.map((p) => {
			const written = p.insight?.provenance?.dataAsOf;
			return written && written !== date ? { ...p, insight: null } : p;
		});
}

/** Problems with the whole snapshot (not counting pairs that would be dropped). */
export function snapshotProblems(s) {
	if (!s || typeof s !== "object") return ["snapshot is not an object"];
	const out = [];
	if (!isDate(s.asOf)) out.push("asOf is not a YYYY-MM-DD date");
	if (!isCode(s.base)) out.push("base is not a currency code");
	if (!Array.isArray(s.pairs) || s.pairs.length === 0) out.push("pairs is empty");
	else {
		s.pairs.forEach((p) => out.push(...pairProblems(p)));
		const other = s.pairs.filter((p) => p?.analytics?.coverage?.last !== s.asOf);
		if (other.length) out.push(`${other.map((p) => `${p?.base}-${p?.quote}`).join(", ")}: rates are from another day than ${s.asOf}`);
	}
	if (s.rankings && s.rankings.endDate !== s.asOf) out.push("rankings are from another day than the pairs");
	const rows = s.rankings?.rows;
	if (!Array.isArray(rows) || rows.length < 10) out.push("rankings.rows is missing or too short");
	else if (!rows.every((r) => isCode(r.code) && (r.isBase || isNum(r.changePct)))) out.push("rankings.rows have a bad row");
	return out;
}

/**
 * Keep the pairs that pass, and say which were dropped. The caller decides
 * what to do when nothing is left.
 */
export function keepValidPairs(pairs) {
	const kept = [];
	const dropped = [];
	for (const p of pairs || []) {
		const problems = pairProblems(p);
		if (problems.length) dropped.push({ pair: `${p?.base}-${p?.quote}`, problems });
		else kept.push(p);
	}
	return { kept, dropped };
}

/** JSON with keys sorted at every level, so refreshes give small, readable diffs. */
export function stableStringify(value) {
	const sort = (v) => {
		if (Array.isArray(v)) return v.map(sort);
		if (v && typeof v === "object") {
			return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])]));
		}
		return v;
	};
	return `${JSON.stringify(sort(value), null, 2)}\n`;
}
