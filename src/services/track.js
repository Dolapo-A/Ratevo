import { track as send } from "@vercel/analytics";

/**
 * The three things worth counting after a release: use of the converter on a phone,
 * loads that failed, and presses of Try again. Each records the pair and the page's
 * state. The amount someone types is never passed in, so it can't be recorded.
 */
export const EVENTS = { converter: "Converter used on a phone", failed: "Rates failed to load", retry: "Try again pressed" };

export function track(event, { pair, state }) {
	try {
		send(event, { pair, state });
	} catch {
		// Counting must never break the page.
	}
}
