/**
 * The visitor's saved currency pairs ("Your currencies"), kept on this device.
 *
 * There are no accounts, so the list lives in localStorage. Storage can be
 * missing or throw (private windows, blocked site data, a full quota), and a
 * stored value can be anything a previous version or another tab wrote, so every
 * read is validated and every failure falls back to an empty list rather than
 * breaking the page.
 */

import { isSupportedCurrency } from "../config/supportedCurrencies";

export const STORAGE_KEY = "ratevo.savedPairs.v1";
export const MAX_PAIRS = 12;

export function pairKey(pair) {
	return `${pair.base}-${pair.quote}`;
}

export function isValidPair(pair) {
	return Boolean(
		pair &&
			isSupportedCurrency(pair.base) &&
			isSupportedCurrency(pair.quote) &&
			pair.base !== pair.quote
	);
}

/** Keeps valid pairs, drops duplicates, keeps the first MAX_PAIRS. */
export function normalisePairs(list) {
	if (!Array.isArray(list)) return [];
	const seen = new Set();
	const out = [];
	for (const item of list) {
		const pair = item && { base: String(item.base || "").toUpperCase(), quote: String(item.quote || "").toUpperCase() };
		if (!isValidPair(pair)) continue;
		const key = pairKey(pair);
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(pair);
		if (out.length >= MAX_PAIRS) break;
	}
	return out;
}

/** Returns `null` when nothing has ever been saved, so a first visit can be told apart from an emptied list. */
export function loadPairs(storage = safeStorage()) {
	if (!storage) return null;
	try {
		const raw = storage.getItem(STORAGE_KEY);
		if (raw === null) return null;
		return normalisePairs(JSON.parse(raw));
	} catch {
		return [];
	}
}

export function savePairs(list, storage = safeStorage()) {
	if (!storage) return;
	try {
		storage.setItem(STORAGE_KEY, JSON.stringify(normalisePairs(list)));
	} catch {
		// Full or blocked storage: the list still works for this visit.
	}
}

export function addPair(list, pair) {
	if (!isValidPair(pair)) return list;
	if (list.some((p) => pairKey(p) === pairKey(pair))) return list;
	return normalisePairs([...list, pair]);
}

export function removePair(list, pair) {
	return list.filter((p) => pairKey(p) !== pairKey(pair));
}

export function hasPair(list, pair) {
	return isValidPair(pair) && list.some((p) => pairKey(p) === pairKey(pair));
}

function safeStorage() {
	try {
		return typeof window !== "undefined" ? window.localStorage : null;
	} catch {
		return null;
	}
}

/** Forgets this device's list, once it has been copied into an account. */
export function clearPairs(storage = safeStorage()) {
	if (!storage) return;
	try {
		storage.removeItem(STORAGE_KEY);
	} catch {
		// Nothing to do: the list is simply left behind.
	}
}
