/**
 * src/services/pairLabels.js
 *
 * One vocabulary for a currency pair (docs/methodology.md §7 in the API, "Labels").
 *
 * The engine publishes stable keys (`scoreDetail.band: "soft"`). This file turns
 * each key into the one word the reader sees. The API's lib/pairLabels.js
 * is the same file: the page prints these words and the AI summary is told to use
 * them, so the two can't describe one pair two ways. Change both together.
 *
 * The verdict comes from the score and nothing else. Pure, no imports.
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/** The verdict, from the score's band. */
export const VERDICTS = {
	strong: "Rising strongly",
	positive: "Rising",
	balanced: "Flat",
	soft: "Slipping",
	weak: "Falling",
};

/** How big the day-to-day changes are. */
export const DAILY_MOVEMENT = {
	low: "Calm",
	moderate: "Moderate swings",
	high: "Large swings",
	very_high: "Very large swings",
};

/** Whether the latest moves are bigger or smaller than the earlier ones. */
export const CHANGE_OF_PACE = {
	strong: "Speeding up",
	moderate: "Same pace",
	weak: "Slowing down",
};

/** "last 30 days", "last 6 months", "since yesterday". */
export function windowPhrase(days) {
	if (!isNum(days)) return "this period";
	if (days <= 1) return "since yesterday";
	if (days === 180) return "last 6 months";
	if (days === 365) return "last year";
	return `last ${days} days`;
}

/** "30-day", "6-month", "1-year", for use before a noun. */
export function spanAdjective(days) {
	if (!isNum(days)) return "period";
	if (days <= 1) return "1-day";
	if (days === 180) return "6-month";
	if (days === 365) return "1-year";
	return `${days}-day`;
}

/**
 * Where today's rate sits between the period's low and high (0 to 1).
 * "At" is only for a rate that is the high or the low; close to it is "Near".
 * `flat` is for a rate that never moved, which has no high or low to sit between.
 */
export function rangePositionPhrase(position, days, { flat = false } = {}) {
	if (!isNum(position)) return null;
	if (flat) return days <= 1 ? "The same as yesterday" : `The same all through the ${windowPhrase(days)}`;
	const span = spanAdjective(days);
	if (position >= 1) return `At its ${span} high`;
	if (position >= 0.85) return `Near its ${span} high`;
	if (position >= 0.65) return `Higher than most of the ${windowPhrase(days)}`;
	if (position > 0.35) return `About in the middle of its ${span} range`;
	if (position > 0.15) return `Lower than most of the ${windowPhrase(days)}`;
	if (position > 0) return `Near its ${span} low`;
	return `At its ${span} low`;
}

/** "It rose on 11 of the 28 days we could compare." */
export function risingDaysSentence(dayCounts) {
	const { recorded, up } = dayCounts ?? {};
	if (!isNum(recorded) || !isNum(up) || recorded < 1) return null;
	return recorded === 1
		? `It ${up ? "rose" : "fell or stayed level"} on the one day we could compare.`
		: `It rose on ${up} of the ${recorded} days we could compare.`;
}

/** "29 of 31 days recorded" */
export function daysRecordedLabel(recorded, expected) {
	if (!isNum(recorded) || !isNum(expected) || expected < 1) return null;
	return `${recorded} of ${expected} days recorded`;
}

/** "2 of 31 days have no recorded rate.", or null when none are missing. */
export function missingDaysSentence(recorded, expected) {
	if (!isNum(recorded) || !isNum(expected)) return null;
	const missing = expected - recorded;
	if (missing <= 0) return null;
	return `${missing} of ${expected} days ${missing === 1 ? "has" : "have"} no recorded rate.`;
}

/** Every label for one pair, from an `analyse()` result. Null where it can't be measured. */
export function pairLabels(analytics) {
	const w = analytics?.coverage?.window;
	return {
		verdict: VERDICTS[analytics?.scoreDetail?.band] ?? null,
		dailyMovement: DAILY_MOVEMENT[analytics?.volatility] ?? null,
		changeOfPace: CHANGE_OF_PACE[analytics?.momentum] ?? null,
		direction: risingDaysSentence(analytics?.dayCounts),
		daysRecorded: daysRecordedLabel(w?.recordedDays, w?.expectedDays),
	};
}
