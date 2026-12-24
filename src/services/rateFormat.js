/**
 * Formatting a rate for reading. The only place in the app that decides how many
 * decimals a rate gets, so the same rate can't appear at two precisions.
 *
 * The rule (methodology.md §5, "Rounding"; the API's lib/rateFormat.js mirrors it):
 *
 *   100 or more     2 decimals             1,398.92
 *   1 up to 100     4 decimals             1.0678
 *   below 1         4 significant figures  0.005787
 *
 * Two decimals everywhere made EUR/USD print 1.07 for both today's rate and its
 * 30-day low, so a move the page described could not be seen in its figures.
 *
 * A pair's other figures (its low, its high, the size of a change, the chart's
 * labels) take their decimals from today's rate, not from themselves. Pass
 * today's rate as `reference` for those. Always pass unrounded values: rounding
 * happens here, once, at the end.
 */

const MINUS = "−";
/** Past this the digits are the float's, not the rate's. */
const MAX_DECIMALS = 20;

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

function decimalsByMagnitude(magnitude) {
	if (magnitude >= 100) return 2;
	if (magnitude >= 1) return 4;
	return Math.min(MAX_DECIMALS, 3 - Math.floor(Math.log10(magnitude)));
}

/**
 * How many decimals a pair's figures get, chosen from today's rate.
 *
 * Checked again after rounding, so a rate a hair under a boundary is written the
 * way the number it rounds to is: 99.99999 is "100.00", not "100.0000".
 */
export function rateDecimals(rate) {
	if (!isNum(rate) || rate === 0) return 2;
	const magnitude = Math.abs(rate);
	const decimals = decimalsByMagnitude(magnitude);
	return decimalsByMagnitude(Number(magnitude.toFixed(decimals)) || magnitude);
}

function fixed(value, decimals) {
	return value.toLocaleString("en-US", {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals,
	});
}

/**
 * A rate as a reader parses it, or an em dash when there is none to show.
 *
 * @param {number|null|undefined} value
 * @param {number|null} [reference] today's rate for the same pair, which sets the
 *   decimals. Leave it out when `value` is today's rate.
 */
export function fmtRate(value, reference = value) {
	if (!isNum(value)) return "—";
	if (value === 0) return "0";

	let decimals = rateDecimals(isNum(reference) && reference !== 0 ? reference : value);
	// A level is never zero. If today's decimals would print it as zero (a currency
	// that lost its zeros inside the window), it keeps its own.
	if (Number(value.toFixed(decimals)) === 0) decimals = rateDecimals(value);
	const text = fixed(Math.abs(value), decimals);
	return value < 0 ? `${MINUS}${text}` : text;
}

/**
 * The size of a change in a rate, without its sign, at the decimals of the rate it
 * belongs to. Null when it rounds to nothing, so the caller has to say so in
 * words instead of printing "0.0000".
 */
export function fmtRateChange(change, todayRate) {
	if (!isNum(change)) return null;
	const decimals = rateDecimals(isNum(todayRate) ? todayRate : change);
	const magnitude = Math.abs(change);
	if (Number(magnitude.toFixed(decimals)) === 0) return null;
	return fixed(magnitude, decimals);
}

/**
 * `1 USD = 1,330.64 NGN`, or an em dash when any part of that is unknown.
 *
 * The pair comes first because it is what the reader is looking up. A rate printed
 * without its pair is not yet a measurement, so a missing part withholds the whole
 * line rather than leaving a dash in the middle of it.
 */
export function fmtRateLine(base, quote, rate) {
	if (!base || !quote || !isNum(rate)) return "—";
	return `1 ${base} = ${fmtRate(rate)} ${quote}`;
}

/** `USD → NGN`, for a column that already carries the rate beside it. */
export function fmtPair(base, quote) {
	if (!base || !quote) return "—";
	return `${base} → ${quote}`;
}
