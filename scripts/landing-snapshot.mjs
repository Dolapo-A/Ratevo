/**
 * Refreshes the landing page's stored numbers: src/landing/data/snapshot.json.
 *
 *   npm run landing:snapshot          fetch now and overwrite the file
 *   (runs automatically at the start of npm run build)
 *
 * For every pair in PAIRS it asks the same live API the app uses for the
 * 30-day analytics, the AI summary (cached on the server) and 30 days of daily
 * rates for the sparklines, plus the currency rankings against BASE.
 *
 * Failure rules, so a deploy never breaks because the API is down:
 *   - a pair that fails to load or fails validation is dropped with a warning;
 *   - a pair whose latest rate is from another day than the rankings is dropped,
 *     so the page never mixes dates;
 *   - if the rankings fail, or no pair is left, the stored file is kept as it is.
 *
 * To change which pairs the page shows, edit src/landing/pairs.js and run
 * the script. snapshot.json can also be edited by
 * hand; the build only replaces it after a fresh, valid fetch.
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import process from "node:process";
import { PAIRS } from "../src/landing/pairs.js";
import { keepValidPairs, onOneDate, snapshotProblems, stableStringify } from "../src/landing/snapshotShape.js";

const BASE = "USD"; // the currency the rankings are measured against
const PERIOD = 30; // analytics and AI summary window
const HISTORY_DAYS = 30; // daily rates for the "Your currencies" sparklines

const API = (process.env.VITE_RATEVO_API_URL || "https://currency-exchange-api-eight.vercel.app").replace(/\/+$/, "");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "src/landing/data/snapshot.json");

const qs = (o) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)])).toString();

async function get(route) {
	const res = await fetch(`${API}${route}`, { signal: AbortSignal.timeout(60_000) });
	if (!res.ok) throw new Error(`${route} answered ${res.status}`);
	return res.json();
}

/** Only what PairInsight reads, so the page's bundle stays small. */
function trimInsight(r) {
	if (!r) return null;
	return {
		pair: r.pair,
		period: r.period,
		insight: r.insight ?? null,
		insightUnavailable: r.insightUnavailable ?? null,
		provenance: r.provenance ?? null,
		measured: r.measured
			? {
					coverage: {
						selectedPeriodMissingDays: r.measured.coverage?.selectedPeriodMissingDays ?? null,
						selectedPeriodRecordedDays: r.measured.coverage?.selectedPeriodRecordedDays ?? null,
						selectedPeriodExpectedDays: r.measured.coverage?.selectedPeriodExpectedDays ?? null,
					},
					selectedPeriod: { days: r.measured.selectedPeriod?.days ?? null },
				}
			: null,
	};
}

async function fetchPair(key) {
	const [base, quote] = key.split("-");
	const [analytics, insight, history] = await Promise.all([
		get(`/api/analytics?${qs({ base, quote, period: PERIOD })}`),
		get(`/api/insights?${qs({ base, quote, period: PERIOD })}`).catch((e) => {
			console.warn(`landing-snapshot: no AI summary for ${key} (${e.message}); the card will say it is unavailable.`);
			return null;
		}),
		get(`/api/history?${qs({ currencyA: base, currencyB: quote, period: HISTORY_DAYS })}`),
	]);
	return { base, quote, analytics, insight: trimInsight(insight), history: { data: history.data } };
}

async function main() {
	let rankings;
	try {
		rankings = await get(`/api/strength?${qs({ base: BASE, period: PERIOD })}`);
	} catch (error) {
		console.warn(`landing-snapshot: could not fetch the rankings (${error.message}). Keeping the stored snapshot.json.`);
		return;
	}

	const results = await Promise.allSettled(PAIRS.map(fetchPair));
	const fetched = [];
	results.forEach((r, i) => {
		if (r.status === "fulfilled") fetched.push(r.value);
		else console.warn(`landing-snapshot: dropped ${PAIRS[i]} (${r.reason?.message}).`);
	});
	const { kept, dropped } = keepValidPairs(onOneDate(fetched, rankings.endDate));
	dropped.forEach((d) => console.warn(`landing-snapshot: dropped ${d.pair}: ${d.problems.join("; ")}`));
	if (kept.length === 0) {
		console.warn("landing-snapshot: no pair passed. Keeping the stored snapshot.json.");
		return;
	}

	const snapshot = {
		asOf: rankings.endDate,
		base: BASE,
		period: PERIOD,
		historyDays: HISTORY_DAYS,
		fetchedAt: new Date().toISOString(),
		source: API,
		pairs: kept,
		rankings,
	};
	const problems = snapshotProblems(snapshot);
	if (problems.length) {
		console.warn(`landing-snapshot: unexpected shape, keeping the stored snapshot.json:\n  - ${problems.join("\n  - ")}`);
		return;
	}
	await writeFile(file, stableStringify(snapshot));
	console.log(`landing-snapshot: wrote ${kept.length} pairs, rates as of ${snapshot.asOf}.`);
}

await main();
