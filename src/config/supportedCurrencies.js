import { REGION_CODES } from "./currencyRegions";

/**
 * Every currency Ratevo supports, known without a request, so a code in the
 * address can be checked before anything is asked of the API. Matches
 * /api/currencies; XDR (the IMF's unit) belongs to no region.
 */
const CODES = [...REGION_CODES, "XDR"].sort();
const KNOWN = new Set(CODES);

export function isSupportedCurrency(code) {
	return KNOWN.has(code);
}

function nameOf(code) {
	try {
		return new Intl.DisplayNames(["en"], { type: "currency" }).of(code);
	} catch {
		return code;
	}
}

/** `{ USD: { name } }`, used until the API's own list arrives or when it can't be loaded. */
export const LOCAL_CURRENCIES = Object.fromEntries(CODES.map((code) => [code, { name: nameOf(code) }]));
