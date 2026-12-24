import { track as send } from "@vercel/analytics";

/**
 * The things worth counting after a release: use of the converter on a phone, loads
 * that failed, presses of Try again, amounts that couldn't be read, and how many
 * presses of Save end with a saved pair. Each records the pair and a state: the
 * page's, or for an amount which message was shown. The amount someone types is never passed in, so it can't be recorded.
 */
export const EVENTS = {
	converter: "Converter used on a phone",
	failed: "Rates failed to load",
	retry: "Try again pressed",
	amountMessage: "Amount message shown",
	saveTapped: "Save pressed",
	pairSaved: "Pair saved",
};

export function track(event, { pair, state }) {
	try {
		send(event, { pair, state });
	} catch {
		// Counting must never break the page.
	}
}
