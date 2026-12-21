/**
 * The landing page shows stored figures from its snapshot, and Dolapo wants no
 * dates on it: a date there only tells a visitor how old the snapshot is.
 *
 * The figures stay; the dates go. The AI summary is written text, so dates are
 * taken out of it here rather than in the app, where they belong.
 */

const ISO_DATE = /\d{4}-\d{2}-\d{2}/;

/**
 * Remove "on 2026-11-03" and "set on 2026-11-06" from a sentence. Returns null
 * if a date is still left in it (for example "from X to Y"), so a caller can
 * drop that sentence rather than show half of it.
 */
export function stripDates(text) {
	if (typeof text !== "string") return text ?? null;
	const out = text.replace(/\s+(?:set\s+)?on\s+\d{4}-\d{2}-\d{2}/g, "");
	return ISO_DATE.test(out) ? null : out;
}

/** An /api/insights response with every date taken out, for the landing page. */
export function datelessInsight(response) {
	const insight = response?.insight;
	if (!insight) return response;
	const observations = Array.isArray(insight.keyObservations)
		? insight.keyObservations.map(stripDates).filter(Boolean)
		: insight.keyObservations;
	return {
		...response,
		// PairInsight prints "Data as of <date>" from this.
		provenance: response.provenance ? { ...response.provenance, dataAsOf: null } : response.provenance,
		insight: {
			...insight,
			summary: stripDates(insight.summary),
			trendExplanation: stripDates(insight.trendExplanation),
			performanceSummary: stripDates(insight.performanceSummary),
			keyObservations: observations,
			// About which days are stored and missing, so it is all dates.
			historicalContext: null,
		},
	};
}
