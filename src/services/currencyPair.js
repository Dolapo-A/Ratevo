/**
 * Rules for keeping the two converter pickers on two *different* currencies.
 *
 * A pair of one currency with itself (USD → USD) has no rate to show, no chart
 * and no analytics, so the page goes blank. These helpers are pure so the rules
 * can be tested without rendering the app.
 */

/**
 * Where to point when the visitor's own currency cannot be used — either it is
 * unsupported, or it is already the base currency on screen. Ordered so the most
 * widely traded pair comes first.
 */
export const DEFAULT_TARGET_CURRENCIES = ["EUR", "GBP", "JPY", "CAD", "AUD"];

/**
 * The currency the second picker should open on.
 *
 * Uses the visitor's detected currency when we support it and it differs from
 * the first picker. Otherwise falls back to the first supported currency in
 * DEFAULT_TARGET_CURRENCIES that differs from the first picker, so a visitor in
 * the US (detected USD, base USD) lands on USD → EUR rather than USD → USD.
 *
 * @param {object} args
 * @param {string|undefined|null} args.detected  currency from the visitor's location
 * @param {Record<string, unknown>|null|undefined} args.currencies  supported currencies, keyed by code
 * @param {string} args.fromCurrency  the first picker's currency
 * @returns {{ currency: string, unsupportedDetected: string|null }}
 *   `unsupportedDetected` is set when the visitor's currency was dropped because
 *   we have no rates for it, so the caller can say so.
 */
export function pickTargetCurrency({ detected, currencies, fromCurrency }) {
	const supported = (code) => !!(code && currencies && currencies[code]);

	if (supported(detected) && detected !== fromCurrency) {
		return { currency: detected, unsupportedDetected: null };
	}

	const fallback =
		DEFAULT_TARGET_CURRENCIES.find((c) => supported(c) && c !== fromCurrency) ||
		// Never hand back the base itself, even if the list has not loaded.
		(fromCurrency === "EUR" ? "USD" : "EUR");

	return {
		currency: fallback,
		unsupportedDetected: detected && !supported(detected) ? detected : null,
	};
}

/**
 * The pair after the user picks `picked` on one `side` ("from" or "to").
 *
 * Picking the currency already on the other side swaps the two, the way most
 * converters behave, instead of leaving both pickers on the same currency.
 *
 * @param {{ from: string, to: string }} pair  the pair on screen
 * @param {"from"|"to"} side  which picker the user changed
 * @param {string} picked  the currency they chose
 * @returns {{ from: string, to: string, swapped: boolean }}
 */
export function selectCurrency(pair, side, picked) {
	const { from, to } = pair;
	if (side === "from") {
		if (picked === to && to) return { from: picked, to: from, swapped: true };
		return { from: picked, to, swapped: false };
	}
	if (picked === from && from) return { from: to, to: picked, swapped: true };
	return { from, to: picked, swapped: false };
}
