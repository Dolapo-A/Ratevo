/**
 * Plain-language wording for the engine's measurements.
 *
 * The engine returns stable keys (`trend: "upward"`, `volatility: "moderate"`,
 * `range.position: 0.51`, `scoreDetail.band: "balanced"`) alongside its own
 * labels. Those labels were written for an analyst ("Upward", "11.0%
 * annualised", "Mid-range · 51%"), and none of them says which currency got
 * stronger. This module turns the keys into words a person converting money can
 * repeat back, and it always names the currencies.
 *
 * Everything here works from figures the engine already measured. The only
 * arithmetic is unit conversion (a percentage of today's rate, a share of days);
 * nothing is estimated, and every function returns null when its input is
 * missing so the caller can show its "not ready yet" state instead.
 */

import { fmtRateChange } from "./rateFormat";
import { pctSign } from "./percentFormat";
import { formatDate } from "./dateFormat";

const isNum = (v) => v !== null && v !== undefined && Number.isFinite(v);

/** "last 30 days", "last 7 days", "since yesterday". */
export function windowPhrase(days) {
	if (!isNum(days)) return "this period";
	if (days <= 1) return "since yesterday";
	if (days === 180) return "last 6 months";
	if (days === 365) return "last year";
	return `last ${days} days`;
}

/** "30 days", "6 months", "1 day", for use after "the". */
export function spanPhrase(days) {
	if (!isNum(days)) return "period";
	if (days <= 1) return "day";
	if (days === 180) return "6 months";
	if (days === 365) return "year";
	return `${days} days`;
}

/** "30-day", "6-month", "1-year", for use before a noun. */
export function spanAdjective(days) {
	if (!isNum(days)) return "period";
	if (days <= 1) return "1-day";
	if (days === 180) return "6-month";
	if (days === 365) return "1-year";
	return `${days}-day`;
}

/** Period chip labels. The shortest window is the change since the previous daily rate, not a rolling 24 hours. */
export function chipLabel(label) {
	return label === "24H" ? "1D" : label;
}

/**
 * Where today's rate sits inside the period's low–high range.
 * Same cut points as the engine's `positionLabel`, so the two can never disagree.
 */
export function rangePositionPhrase(position, days) {
	if (!isNum(position)) return null;
	const span = spanAdjective(days);
	if (position >= 0.85) return `Near its ${span} high`;
	if (position >= 0.65) return `Higher than most of the ${windowPhrase(days)}`;
	if (position > 0.35) return `About in the middle of its ${span} range`;
	if (position > 0.15) return `Lower than most of the ${windowPhrase(days)}`;
	return `Near its ${span} low`;
}

/** The same position as a short clause for the summary sentence. */
function rangePositionClause(position, days) {
	if (!isNum(position)) return null;
	const span = windowPhrase(days);
	if (position >= 0.85) return `close to the highest it's been in the ${span}`;
	if (position >= 0.65) return `higher than usual for the ${span}`;
	if (position > 0.35) return `about average for the ${span}`;
	if (position > 0.15) return `lower than usual for the ${span}`;
	return `close to the lowest it's been in the ${span}`;
}

const TREND = {
	strong_upward: { head: "rising strongly against", verb: "has been gaining strongly against", arrow: "↑" },
	upward: { head: "rising against", verb: "has been slowly gaining against", arrow: "↑" },
	neutral: { head: null, verb: null, arrow: "→" },
	downward: { head: "falling against", verb: "has been slowly losing ground to", arrow: "↓" },
	strong_downward: { head: "falling sharply against", verb: "has been losing ground fast to", arrow: "↓" },
};

/** "USD rising against NGN", "No clear direction". */
export function trendHeadline(trend, base, quote) {
	const t = TREND[trend];
	if (!t) return null;
	if (!t.head) return "No clear direction";
	return `${base} ${t.head} ${quote}`;
}

export function trendArrow(trend) {
	return TREND[trend]?.arrow ?? null;
}

/** What the momentum label means, for the "Momentum" tile. */
export function momentumSentence(momentum) {
	return (
		{
			strong: "Recent moves have been bigger than the earlier ones.",
			moderate: "Recent moves have been about the same size as the earlier ones.",
			weak: "Recent moves have been smaller than the earlier ones.",
		}[momentum] ?? null
	);
}

const VOLATILITY = {
	low: { name: "Calm", clause: "small day-to-day moves" },
	moderate: { name: "Moderate swings", clause: "moderate day-to-day swings" },
	high: { name: "Large swings", clause: "large day-to-day swings" },
	very_high: { name: "Very large swings", clause: "very large day-to-day swings" },
};

export function volatilityName(volatility) {
	return VOLATILITY[volatility]?.name ?? null;
}

/**
 * "On a typical day the rate moves about 0.6%, or roughly 8 NGN per USD."
 *
 * Takes the engine's `typicalDailyMovePct`, the median size of a day's move.
 * Not `dailyVolPct`: that is a standard deviation, which a few large days pull
 * well above what an ordinary day looks like. Multiplying by today's rate only
 * changes the unit from percent to the quote currency.
 */
export function typicalDayMove(typicalDailyMovePct, rate, base, quote) {
	if (!isNum(typicalDailyMovePct)) return null;
	const pct =
		typicalDailyMovePct < 0.1 ? typicalDailyMovePct.toFixed(2) : typicalDailyMovePct.toFixed(1);
	const lead = `On a typical day the rate moves about ${pct}%`;
	if (!isNum(rate) || !base || !quote) return `${lead}.`;
	const abs = (typicalDailyMovePct / 100) * rate;
	// Rounded to what a person would say out loud: whole units, or two
	// significant figures below one.
	const amount = abs >= 1 ? Math.round(abs).toLocaleString("en-US") : String(Number(abs.toPrecision(2)));
	return `${lead}, or roughly ${amount} ${quote} per ${base}.`;
}

/**
 * Which way the move goes once it is rounded for the page: 1, −1, or 0 when the
 * change in the rate is too small to show at the rate's own decimals.
 */
export function moveDirection(move, pct) {
	const changePct = isNum(pct) ? pct : move?.pct;
	if (!isNum(changePct)) return 0;
	if (move && isNum(move.abs)) return fmtRateChange(move.abs, move.to) === null ? 0 : Math.sign(move.abs);
	return pctSign(changePct, 1);
}

/**
 * "+1.3%: 1 USD now buys 16.88 more NGN than 30 days ago."
 * The percentage leads, because "16.88 more NGN" means nothing until you know
 * the size of the rate. Uses the engine's measured levels; falls back to the
 * percentage alone. A change that rounds to nothing is said in words: "1 GBP buys
 * about the same EUR as 30 days ago."
 */
export function moveSentence(move, pct, base, quote, days) {
	const changePct = isNum(pct) ? pct : move?.pct;
	if (!isNum(changePct)) return null;
	const sign = changePct > 0 ? "+" : changePct < 0 ? "−" : "";
	const magnitude = pctMagnitude(changePct);
	const pctText = magnitude.startsWith("less")
		? `${changePct > 0 ? "Up" : "Down"} ${magnitude}`
		: `${sign}${magnitude}`;
	const ago = days <= 1 ? "yesterday" : `${spanPhrase(days)} ago`;

	if (moveDirection(move, pct) === 0) return `1 ${base} buys about the same ${quote} as ${ago}.`;
	if (move && isNum(move.abs)) {
		const more = move.abs > 0 ? "more" : "fewer";
		return `${pctText}: 1 ${base} now buys ${fmtRateChange(move.abs, move.to)} ${more} ${quote} than ${ago}.`;
	}
	return `${pctText}: 1 ${base} buys ${changePct > 0 ? "more" : "less"} ${quote} than ${ago}.`;
}

/** "NGN has lost 18.0% against USD over the past year." `move` is from pastYearMove. */
export function pastYearSentence(move) {
	if (!move) return null;
	const { code, against, pct } = move;
	if (Math.abs(pct) < 0.05) return `${code} is about level with ${against} over the past year.`;
	return `${code} has ${pct > 0 ? "gained" : "lost"} ${pctMagnitude(pct)} against ${against} over the past year.`;
}

/**
 * "It went up on 14 of the 25 days we could compare." from the engine's own counts.
 *
 * It used to multiply the share of rising days by the window length, which
 * counted days with no recorded rate as if they had been observed.
 */
export function risingDaysSentence(dayCounts) {
	const recorded = dayCounts?.recorded;
	const up = dayCounts?.up;
	if (!isNum(recorded) || !isNum(up) || recorded < 1) return null;
	return recorded === 1
		? `It went ${up ? "up" : "down or stayed level"} on the one day we could compare.`
		: `It went up on ${up} of the ${recorded} days we could compare.`;
}

/**
 * A percentage magnitude at `digits` places. A move that is not zero but would
 * print as zero reads "less than 0.1%" instead, matching the engine's rule
 * (docs/methodology.md, "Rounding"), so no sentence says "rose 0.0%".
 */
export function pctMagnitude(value, digits = 1) {
	const abs = Math.abs(value);
	const floor = 10 ** -digits;
	if (abs > 0 && abs < floor / 2) return `less than ${floor.toFixed(digits)}%`;
	return `${abs.toFixed(digits)}%`;
}

/**
 * The one sentence that opens the card.
 * "Today's rate is about average for the last 30 days. USD has been slowly
 * gaining against NGN, with moderate day-to-day swings."
 */
export function summarySentence(analytics, base, quote, { withRange = true } = {}) {
	if (!analytics) return null;
	const days = analytics.range?.days ?? analytics.period;
	const parts = [];

	// The pair view prints range position beside its own track, so it asks for
	// the sentence without it rather than saying the same thing twice.
	const r = analytics.range;
	const position = Number.isFinite(r?.position) ? r.position : Number.isFinite(r?.positionPct) ? r.positionPct / 100 : null;
	const where = withRange ? rangePositionClause(position, days) : null;
	if (where) parts.push(`Today's rate is ${where}.`);

	const t = TREND[analytics.trend];
	const swings = VOLATILITY[analytics.volatility]?.clause;
	if (t) {
		const lead = t.verb
			? `${base} ${t.verb} ${quote}`
			: `${base} hasn't moved in a clear direction against ${quote}`;
		parts.push(swings ? `${lead}, with ${swings}.` : `${lead}.`);
	} else if (swings) {
		parts.push(`The rate has had ${swings}.`);
	}

	return parts.length ? parts.join(" ") : null;
}

const SCORE_BANDS = {
	strong: "Rising strongly",
	positive: "Rising",
	balanced: "Steady",
	soft: "Slipping",
	weak: "Falling",
};

export function scoreBandName(band) {
	return SCORE_BANDS[band] ?? null;
}

export function scoreDefinition(base, quote, days) {
	return `How ${base} has done against ${quote} over the ${windowPhrase(days)}. 50 means no clear direction, 100 means rising strongly and steadily, and 0 means falling strongly and steadily. It describes the past and doesn't predict the future.`;
}

const PART_NAMES = {
	performance: "How far it moved",
	momentum: "Change of pace",
	trend: "Direction",
	stability: "Steadiness",
};

/** Within this many points of zero, a part is described as not pushing either way. */
const NEAR_ZERO_POINTS = 0.5;

/**
 * One part of the score in words that agree with the sign of its points.
 *
 * The wording follows what the engine measured, not only the sign. A part can
 * push up a little for a reason other than the obvious one: momentum "moderate"
 * on a rising pair adds 2.5 points because the pace held, not because it sped up,
 * and "weak" covers both a slower move and one that has turned round.
 */
function partStatus(component, points, analytics, base, quote) {
	const pct = analytics?.changePct;
	const nearZero = Math.abs(points) < NEAR_ZERO_POINTS;
	const rose = isNum(pct) ? pct > 0 : points > 0;

	if (component.key === "performance") {
		if (nearZero) return "The rate ended close to where it started.";
		if (!isNum(pct)) return null;
		return `${base} ${rose ? "gained" : "lost"} ${pctMagnitude(pct)} against ${quote}.`;
	}

	if (component.key === "momentum") {
		if (nearZero) return "The pace hasn’t changed much.";
		const move = rose ? "The rise" : "The fall";
		return (
			{
				strong: `${move} has sped up.`,
				moderate: `${move} has kept up its pace.`,
				weak: `${move} has slowed down or turned around.`,
			}[analytics?.momentum] ?? null
		);
	}

	if (component.key === "trend") {
		const { up, recorded } = analytics?.dayCounts ?? {};
		if (!isNum(up) || !isNum(recorded) || recorded < 1) return null;
		const share = up / recorded;
		const days = `${up} of ${recorded} ${recorded === 1 ? "day" : "days"}`;
		if (nearZero) {
			return share >= 0.4 && share <= 0.6
				? "Up days and down days were about even."
				: `It rose on ${days}, but didn’t move far enough to set a direction.`;
		}
		if (points > 0) return share < 0.5 ? `It rose on ${days}, but the rises were bigger than the falls.` : `It rose on ${days}.`;
		return share < 0.5 ? `It rose on only ${days}.` : `It rose on ${days}, but the falls were bigger than the rises.`;
	}

	if (component.key === "stability") {
		// `steadiness` is how small the daily moves were, 0 to 100, whichever way the
		// rate went. Older answers don't carry it.
		const steadiness = isNum(component.steadiness) ? component.steadiness : Math.abs(component.value - 50) * 2;
		if (nearZero) {
			return steadiness >= 40
				? "Daily moves were small, but the rate didn’t go far either way."
				: "Daily moves were too mixed to push the score either way.";
		}
		const verb = rose ? "rose" : "fell";
		if (steadiness >= 67) return `It ${verb} steadily, with small daily moves.`;
		if (steadiness >= 40) return `It ${verb} fairly steadily, with medium-sized daily moves.`;
		return `It ${verb}, but with large daily moves.`;
	}
	return null;
}

/**
 * The Trend Score as points added to or taken from 50.
 *
 * `points` comes unrounded from the API. An older stored answer without it falls
 * back to the rounded part score, which can be a few tenths out.
 */
export function scoreParts(analytics, base, quote) {
	const parts = (analytics?.scoreDetail?.components ?? [])
		.filter((c) => isNum(c.weight) && (isNum(c.points) || isNum(c.value)))
		.map((c) => {
			const points = isNum(c.points) ? c.points : c.weight * (c.value - 50);
			return {
				key: c.key,
				name: PART_NAMES[c.key] ?? c.label ?? c.key,
				weightPct: Math.round(c.weight * 100),
				points,
				status: partStatus(c, points, analytics, base, quote),
			};
		});
	return { parts, total: parts.reduce((sum, p) => sum + p.points, 0) };
}

/** "+5.3", "−9.4", "0.0" */
export function fmtPoints(points) {
	const sign = pctSign(points, 1);
	return `${sign > 0 ? "+" : sign < 0 ? "−" : ""}${Math.abs(points).toFixed(1)}`;
}

/** "plus 5.3 points", "minus 9.4 points", for screen readers, which often skip "−". */
export function pointsInWords(points) {
	const sign = pctSign(points, 1);
	return sign === 0 ? "no points" : `${sign > 0 ? "plus" : "minus"} ${Math.abs(points).toFixed(1)} points`;
}

/**
 * Whether the latest window moved faster, slower, or about the same as the one
 * before it, and in which direction.
 *
 * "About the same" covers differences too small to mean anything: under a
 * quarter of a point, or under a quarter of the pair's typical move over a
 * window of this length (daily spread × √days). Without this band a 0.1-point
 * difference between +1.3% and +1.4% was announced as "weaker".
 */
export function paceVerdict({ changePct, priorPeriod, dailyVolPct, days }) {
	if (!isNum(changePct) || !isNum(priorPeriod)) return null;
	const delta = changePct - priorPeriod;
	const typicalWindowMove = isNum(dailyVolPct) && isNum(days) ? dailyVolPct * Math.sqrt(days) : 0;
	const noise = Math.max(0.25, typicalWindowMove * 0.25);

	const nowUp = changePct > 0;
	const priorUp = priorPeriod > 0;

	if (changePct !== 0 && priorPeriod !== 0 && nowUp !== priorUp) {
		return {
			key: nowUp ? "turned_up" : "turned_down",
			headline: nowUp ? "Rising again after a fall" : "Falling after a rise",
		};
	}
	const word = nowUp || (changePct === 0 && priorUp) ? "Rising" : "Falling";
	if (Math.abs(delta) < noise) return { key: "same", headline: `${word} at about the same pace` };
	const faster = Math.abs(changePct) > Math.abs(priorPeriod);
	return { key: faster ? "faster" : "slower", headline: `${word} ${faster ? "faster" : "more slowly"} than before` };
}

/**
 * "USD gained 1.3% against NGN in the last 30 days.
 * That's about the same as the 30 days before, when it gained 1.4%."
 */
export function changeComparisonSentence({ changePct, priorPeriod, verdict, base, quote, days }) {
	if (!isNum(changePct) || !isNum(priorPeriod)) return null;
	const verb = (v) => (v > 0 ? "gained" : v < 0 ? "lost" : "was level at");
	const pct = (v) => pctMagnitude(v);
	// The levels are printed under each bar already, so the sentence keeps to the
	// comparison rather than repeating them.

	const first =
		changePct === 0
			? `${base} ended level against ${quote} over the ${windowPhrase(days)}.`
			: `${base} ${verb(changePct)} ${pct(changePct)} against ${quote} in the ${windowPhrase(days)}.`;

	const before = `the ${spanPhrase(days)} before`;
	const prior =
		priorPeriod === 0 ? "when it ended level" : `when it ${verb(priorPeriod)} ${pct(priorPeriod)}`;

	let second;
	switch (verdict?.key) {
		case "same":
			second = `That's about the same as ${before}, ${prior}.`;
			break;
		case "faster":
			second = `That's a bigger move than ${before}, ${prior}.`;
			break;
		case "slower":
			second = `That's a smaller move than ${before}, ${prior}.`;
			break;
		default:
			second = `It went the other way in ${before}, ${prior}.`;
	}
	return `${first} ${second}`;
}

/** "This month vs the month before", "This week vs the week before". */
export function comparisonTitle(days) {
	if (days === 7) return "This week vs the week before";
	if (days === 30) return "This month vs the month before";
	if (days <= 1) return "Today vs the day before";
	return `The ${windowPhrase(days)} vs the ${spanPhrase(days)} before`;
}

/**
 * "20 Nov: USD rose 1.76% against NGN in a single day, about 5 times a normal day's move."
 * When days are missing the move covers several, and the sentence says so:
 * "22 Nov: USD rose 1.76% against NGN over 2 days (no rate was recorded in between), about 4 times a normal 2-day move."
 */
export function unusualDaySentence(anomaly, base, quote) {
	if (!anomaly || !isNum(anomaly.pct)) return null;
	const dir = anomaly.pct >= 0 ? "rose" : "fell";
	const times = isNum(anomaly.z) ? Math.max(2, Math.round(Math.abs(anomaly.z))) : null;
	const span = anomaly.spanDays > 1 ? anomaly.spanDays : 1;
	const when = span > 1 ? `over ${span} days (no rate was recorded in between)` : "in a single day";
	const scale = times ? `, about ${times} times a normal ${span > 1 ? `${span}-day` : "day's"} move` : "";
	return `${formatDate(anomaly.date)}: ${base} ${dir} ${Math.abs(anomaly.pct).toFixed(2)}% against ${quote} ${when}${scale}.`;
}

export function severityName(severity) {
	return severity === "high" ? "Very unusual" : "Unusual";
}

/** Score not published, in words a reader can act on. */
export const SCORE_NOT_READY = "We need a few more days of rates before we can score this pair.";

/**
 * "We have 12 days of rates for this pair. The 30-day view needs more."
 *
 * Only for a pair whose history has been read and is too short. Never while it is
 * loading or after it failed: then we don't know how much there is.
 */
export function notReadyYet(needDays, haveDays) {
	if (!isNum(needDays)) return "Not available yet. You'll see it here once we have enough daily rates.";
	if (!isNum(haveDays)) return `We don’t have enough rates for the ${needDays}-day view yet.`;
	if (haveDays < 1) return `We don’t have past rates for this pair yet. The ${needDays}-day view needs them.`;
	return `We have ${haveDays} ${haveDays === 1 ? "day" : "days"} of rates for this pair. The ${needDays}-day view needs more.`;
}

/** Unusual days inside the window the page is showing. */
export function anomaliesInView(analytics) {
	const all = analytics?.anomalies || [];
	const from = analytics?.measured?.fromDate ?? analytics?.move?.fromDate ?? null;
	if (!from) return all;
	return all.filter((a) => typeof a.date === "string" && a.date > from);
}
