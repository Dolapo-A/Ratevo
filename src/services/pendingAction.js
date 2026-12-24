import { isValidPair } from "./savedPairs";

/**
 * What a guest was doing when Ratevo asked them to sign in, so it can be
 * finished for them afterwards instead of making them start again.
 *
 *   {
 *     pair:     { base, quote } | null   a pair to save once signed in
 *     amount:   "1,500" | null           what was typed in the converter
 *     alerts:   true | false             asked to be emailed when alerts launch
 *     returnTo: "#/pair/USD-NGN" | null  the page to go back to
 *   }
 *
 * Kept in sessionStorage: it belongs to this tab and this visit only, and
 * survives the trip to Google or to an email app for the code. That is also why
 * a code entered on another device signs in there without the pair.
 *
 * It is forgotten after 30 minutes, so signing in later for another reason
 * doesn't save something the visitor has stopped thinking about.
 */

const KEY = "ratevo.pendingAction.v1";
export const PENDING_MINUTES = 30;

function store() {
	try {
		return typeof window !== "undefined" ? window.sessionStorage : null;
	} catch {
		return null;
	}
}

function readStored() {
	const s = store();
	if (!s) return null;
	try {
		const raw = JSON.parse(s.getItem(KEY) || "null");
		if (!raw || typeof raw !== "object") return null;
		const age = Date.now() - raw.at;
		if (!(age >= 0 && age < PENDING_MINUTES * 60_000)) {
			s.removeItem(KEY);
			return null;
		}
		// Both currencies are ones Ratevo has rates for, and they differ.
		const pair = isValidPair(raw.pair) ? { base: raw.pair.base, quote: raw.pair.quote } : null;
		const amount = typeof raw.amount === "string" && raw.amount.length <= 40 ? raw.amount : null;
		// Only ever an in-app page, never somewhere else.
		const returnTo = typeof raw.returnTo === "string" && raw.returnTo.startsWith("#/") ? raw.returnTo : null;
		const alerts = raw.alerts === true;
		return pair || returnTo || alerts ? { pair, amount, alerts, returnTo, at: raw.at } : null;
	} catch {
		return null;
	}
}

function write(value) {
	const s = store();
	if (!s) return;
	try {
		if (value && (value.pair || value.returnTo || value.alerts)) s.setItem(KEY, JSON.stringify(value));
		else s.removeItem(KEY);
	} catch {
		// Without storage the visitor just lands on the account page afterwards.
	}
}

export function readPendingAction() {
	const stored = readStored();
	if (!stored) return null;
	const { pair, amount, alerts, returnTo } = stored;
	return { pair, amount, alerts, returnTo };
}

export function setPendingAction({ pair = null, amount = null, alerts = false, returnTo = null }) {
	write({ pair, amount, alerts, returnTo, at: Date.now() });
}

/** The pair waiting to be saved, removed so it is saved once. */
export function takePendingPair() {
	const current = readStored();
	if (!current?.pair) return null;
	write({ ...current, pair: null });
	return current.pair;
}

/** Whether they asked for the launch email before signing in, removed so it is recorded once. */
export function takePendingAlerts() {
	const current = readStored();
	if (!current?.alerts) return false;
	write({ ...current, alerts: false });
	return true;
}

/** The page to go back to, removed so it is used once. */
export function takeReturnTo() {
	const current = readStored();
	if (!current?.returnTo) return null;
	write({ ...current, returnTo: null });
	return current.returnTo;
}

export function clearPendingAction() {
	write(null);
}
