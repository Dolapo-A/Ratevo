/**
 * What a guest was doing when Ratevo asked them to sign in, so it can be
 * finished for them afterwards instead of making them start again.
 *
 *   { pair: { base, quote } | null, returnTo: "#/pair/USD-NGN" | null }
 *
 * `pair` is a pair to save once signed in; `returnTo` is the page to go back
 * to. Kept in sessionStorage: it belongs to this tab and this visit only, and
 * survives the moment the visitor switches to their email app for the code.
 */

const KEY = "ratevo.pendingAction.v1";
const CODE = /^[A-Z]{3}$/;

function store() {
	try {
		return typeof window !== "undefined" ? window.sessionStorage : null;
	} catch {
		return null;
	}
}

export function readPendingAction() {
	const s = store();
	if (!s) return null;
	try {
		const raw = JSON.parse(s.getItem(KEY) || "null");
		if (!raw || typeof raw !== "object") return null;
		const pair =
			raw.pair && CODE.test(raw.pair.base || "") && CODE.test(raw.pair.quote || "") && raw.pair.base !== raw.pair.quote
				? { base: raw.pair.base, quote: raw.pair.quote }
				: null;
		// Only ever an in-app page, never somewhere else.
		const returnTo = typeof raw.returnTo === "string" && raw.returnTo.startsWith("#/") ? raw.returnTo : null;
		return pair || returnTo ? { pair, returnTo } : null;
	} catch {
		return null;
	}
}

function write(value) {
	const s = store();
	if (!s) return;
	try {
		if (value && (value.pair || value.returnTo)) s.setItem(KEY, JSON.stringify(value));
		else s.removeItem(KEY);
	} catch {
		// Without storage the visitor just lands on the account page afterwards.
	}
}

export function setPendingAction({ pair = null, returnTo = null }) {
	write({ pair, returnTo });
}

/** The pair waiting to be saved, removed so it is saved once. */
export function takePendingPair() {
	const current = readPendingAction();
	if (!current?.pair) return null;
	write({ ...current, pair: null });
	return current.pair;
}

/** The page to go back to, removed so it is used once. */
export function takeReturnTo() {
	const current = readPendingAction();
	if (!current?.returnTo) return null;
	write({ ...current, returnTo: null });
	return current.returnTo;
}

export function clearPendingAction() {
	write(null);
}
