import { formatDate, isValidISODate } from "./dateFormat";

/**
 * Turning the AI pair summary into something the card can render.
 *
 * The server's text is already checked: every number in it was measured by the
 * engine. This file changes how those numbers look, never what they are, so the
 * summary reads like the rest of the app:
 *
 *   2026-11-24  ->  24 Nov        (the prompt makes the model write ISO dates)
 *   1369.03     ->  1,369.03      (the model does not group digits)
 *
 * It also splits the text into words, so the card can reveal them one at a time
 * and give every figure the "measured" styling.
 */

const TOKEN = /(\d{4}-\d{2}-\d{2})|(\d+(?:\.\d+)?%?)|(\s+)|([^\s\d]+|\d)/g;

/**
 * Group the thousands of a decimal or a large number. A bare four-digit number
 * is left alone, because in prose it is more likely a year ("since 2025") than a
 * rate, and "2,025" would be wrong.
 */
export function groupFigure(raw) {
	const match = /^(\d+)(\.\d+)?(%?)$/.exec(raw);
	if (!match) return raw;
	const [, whole, fraction = "", percent] = match;
	if (!fraction && whole.length < 5) return raw;
	return `${Number(whole).toLocaleString("en-US")}${fraction}${percent}`;
}

const SPAN_AFTER = /^[ -](?:day|days|week|weeks|month|months|year|years)\b/;

/** Whether a whole number is the length of a window, e.g. the 30 in "30-day". */
function isSpanLength(figure, rest) {
	return /^\d+$/.test(figure) && SPAN_AFTER.test(rest);
}

/**
 * Split text into tokens for rendering.
 *
 * @param {string} text
 * @returns {Array<{ text: string, kind: "word" | "space" | "percent" | "number" | "date" }>}
 */
export function insightTokens(text) {
	if (typeof text !== "string" || !text) return [];
	const out = [];
	TOKEN.lastIndex = 0;
	let m;
	while ((m = TOKEN.exec(text))) {
		const [, iso, figure, space, word] = m;
		if (iso) {
			out.push(
				isValidISODate(iso) ? { text: formatDate(iso), kind: "date" } : { text: iso, kind: "word" }
			);
		} else if (figure && isSpanLength(figure, text.slice(TOKEN.lastIndex))) {
			// "30 days", "30-day", "6 months": the length of a window the reader
			// chose, not a measurement, so it reads as an ordinary word.
			out.push({ text: figure, kind: "word" });
		} else if (figure) {
			out.push({ text: groupFigure(figure), kind: figure.endsWith("%") ? "percent" : "number" });
		} else if (space) {
			out.push({ text: " ", kind: "space" });
		} else {
			out.push({ text: word, kind: "word" });
		}
	}
	return out;
}

/** What the tooltip on a figure says. */
export const FIGURE_SOURCE = {
	percent: "Measured change · Ratevo analytics",
	number: "Measured figure · Ratevo analytics",
	date: "Recorded date · Ratevo data",
};

/**
 * Confidence in words: the server's level plus the reason for it.
 *
 * The server decides the level from the data, not the model (see
 * deriveConfidence in the API). The reason names what that decision rests on,
 * most of all how many days of the period have no recorded rate, so the label
 * can never say "full" for a window with gaps in it.
 *
 * @param {"high"|"medium"|"low"} level
 * @param {number} days the selected period
 * @param {number} [missing] days in the period with no rate. Undefined when the
 *   API predates the count, and then the reason makes no claim about gaps.
 */
export function confidenceLabel(level, days, missing, expected = null) {
	const known = Number.isFinite(days) && Number.isFinite(missing);
	// Counted over the window's calendar dates (N + 1, both ends included), the
	// same "26 of 31" the range card prints. Older responses without the
	// expected count fall back to N.
	const total = Number.isFinite(expected) ? expected : days;
	const recorded = known ? `${Math.max(0, total - missing)} of ${total} days recorded` : null;
	const span = Number.isFinite(days) ? `the last ${days} days` : "this period";

	switch (level) {
		case "high":
			return {
				level,
				title: "High confidence",
				reason: !known ? `covers ${span}` : missing === 0 ? `all ${total} days recorded` : recorded,
			};
		case "medium":
			return {
				level,
				title: "Medium confidence",
				reason: known && missing > 0 ? recorded : "some measures need more history",
			};
		case "low":
			return { level, title: "Early read", reason: `history is shorter than ${span}` };
		default:
			return null;
	}
}

/**
 * Reasons the card should not appear at all. Each one means there is nothing
 * the reader could wait for: a currency against itself, or a deployment
 * without the AI switched on or without its table. Every other reason (the
 * daily limit, a refusal, a failed check, the model being down) can clear up
 * later, so it gets the quiet "not available right now" note instead.
 */
const HIDE_FOR = new Set(["same_currency", "not_configured", "cache_unavailable"]);

/**
 * What the card should show for a response.
 *
 * @returns {"loading" | "ready" | "unavailable" | "hidden"}
 */
export function insightState({ response, isLoading, error }) {
	if (isLoading) return "loading";
	if (error) return "unavailable";
	if (!response) return "hidden";
	if (response.insight) return "ready";
	if (HIDE_FOR.has(response.insightUnavailable)) return "hidden";
	return "unavailable";
}
