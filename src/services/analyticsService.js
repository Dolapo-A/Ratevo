import { fetchCurrencies, fetchQuote } from "./currencyService";
import { requestJson } from "./request";

/**
 * The analytics service.
 *
 * Every number the UI shows about a pair comes from here, and every one of them
 * is computed by ratevo-analytics on the server. This layer does no arithmetic
 * of its own — it fetches, and it hands the response over untouched. If a value
 * is missing it is because the engine said it could not be measured, and the UI
 * is responsible for showing that honestly rather than substituting a zero.
 */

const API_BASE_URL =
	import.meta.env.VITE_RATEVO_API_URL ||
	"https://currency-exchange-api-eight.vercel.app";

/** The windows the engine reports, in the order they should be shown. */
export const WINDOW_ORDER = ["1", "7", "30", "90", "180", "365"];

/**
 * @param {string} base
 * @param {string} quote
 * @param {number} period the window currently on screen
 */
export async function fetchAnalytics(base, quote, period = 30) {
	try {
		return await requestJson(
			`${API_BASE_URL}/api/analytics?base=${encodeURIComponent(base)}&quote=${encodeURIComponent(
				quote
			)}&period=${encodeURIComponent(period)}`,
			{ message: "Unable to load analytics for this pair" }
		);
	} catch (error) {
		// 503 means the history table cannot answer this pair yet. That is a
		// normal state for a young dataset, not a crash, so it is marked as its
		// own case rather than a generic failure.
		if (error.status === 503) error.code = "HISTORY_UNAVAILABLE";
		throw error;
	}
}

export { fetchCurrencies, fetchQuote };

/**
 * The AI pair summary for one pair and window. Served by /api/insights.
 *
 * Two kinds of "no summary" come back from the server, and they are handled
 * differently on purpose:
 *
 *   200 with `insight: null`  A normal answer. `insightUnavailable` says why
 *                             (daily_limit_reached, not_configured, ...). It is
 *                             returned as data so the card can choose what to say.
 *   anything not 2xx          A real failure (bad request, no history, crash).
 *                             It is thrown so React Query marks it as an error.
 *
 * Like fetchAnalytics, this hands the response over untouched. The server has
 * already checked every number in the text against the engine's figures.
 */
export async function fetchInsight(base, quote, period = 30) {
	return requestJson(
		`${API_BASE_URL}/api/insights?base=${encodeURIComponent(base)}&quote=${encodeURIComponent(
			quote
		)}&period=${encodeURIComponent(period)}`,
		// The first request for a pair each day waits while the summary is written,
		// which takes longer than reading a rate. It holds nothing else up, and it is
		// never repeated, because each try could pay for another summary.
		{ message: "Unable to load the AI summary for this pair", timeoutMs: 45_000, retry: false }
	);
}

/**
 * Every supported currency, ranked by how it moved against `base` over
 * `period` days. Served by /api/strength.
 */
export async function fetchStrength(base = "USD", period = 30, { volatility = false } = {}) {
	try {
		return await requestJson(
			`${API_BASE_URL}/api/strength?base=${encodeURIComponent(base)}&period=${encodeURIComponent(period)}${
				volatility ? "&include=volatility" : ""
			}`,
			// Volatility reads every day in the window for every currency.
			{ message: "Unable to load currency rankings", timeoutMs: volatility ? 30_000 : undefined }
		);
	} catch (error) {
		if (error.status === 503) error.code = "HISTORY_UNAVAILABLE";
		throw error;
	}
}
