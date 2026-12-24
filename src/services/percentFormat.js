/**
 * Percentages: 2 decimals in charts and tables, 1 in sentences.
 *
 * The sign and the direction come from the figure as printed, not from the raw
 * number. −0.004% prints as "0.00%", so it gets no minus, no arrow and no colour:
 * "−0.0%" tells a reader something fell and then that it didn't.
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

function rounded(value, digits) {
	return Number(value.toFixed(digits));
}

/** 1, −1 or 0: which way a change goes once it is rounded for the page. */
export function pctSign(value, digits = 2) {
	if (!isNum(value)) return 0;
	return Math.sign(rounded(value, digits)) || 0;
}

/** "+1.36%", "−2.23%", "0.00%", or an em dash. */
export function signedPct(value, digits = 2) {
	if (!isNum(value)) return "—";
	const sign = pctSign(value, digits);
	const text = Math.abs(rounded(value, digits)).toLocaleString("en-US", {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	});
	return `${sign > 0 ? "+" : sign < 0 ? "−" : ""}${text}%`;
}
