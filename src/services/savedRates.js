/**
 * services/savedRates.js
 *
 * The last rates each pair showed, kept on this device, so a failed load can show
 * older rates with their date instead of nothing.
 *
 * One pair's saved copy is always from one day: a newer day replaces it whole, and
 * an older answer is ignored, so an old chart is never shown beside a newer rate.
 * Amounts are never stored.
 */
export const SAVED_RATES_KEY = "ratevo.lastRates.v1";
const MAX_SAVED = 6;

function storageOrNull() {
	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

function readAll(storage) {
	try {
		const all = JSON.parse(storage.getItem(SAVED_RATES_KEY) || "{}");
		return all && typeof all === "object" && !Array.isArray(all) ? all : {};
	} catch {
		return {};
	}
}

/** `{ date, rate, analytics: { [period]: … }, history: { [period]: … } }` or null. */
export function loadSavedRates(base, quote, storage = storageOrNull()) {
	if (!storage) return null;
	const entry = readAll(storage)[`${base}-${quote}`];
	return entry && typeof entry.date === "string" && Number.isFinite(entry.rate) ? entry : null;
}

/**
 * @param {{ date: string, rate: number, period: number, analytics?: object, history?: object }} seen
 */
export function saveRates(base, quote, { date, rate, period, analytics, history }, storage = storageOrNull()) {
	if (!storage || !date || !Number.isFinite(rate)) return;
	const all = readAll(storage);
	const key = `${base}-${quote}`;
	const before = all[key];
	if (before?.date > date) return;
	const same = before?.date === date ? before : { analytics: {}, history: {} };
	delete all[key];
	all[key] = {
		date,
		rate,
		analytics: { ...same.analytics, ...(analytics && { [period]: analytics }) },
		history: { ...same.history, ...(history && { [period]: history }) },
	};
	// Insertion order is oldest first, so the front of the list goes when it is full.
	const keys = Object.keys(all);
	keys.slice(0, Math.max(0, keys.length - MAX_SAVED)).forEach((k) => delete all[k]);
	try {
		storage.setItem(SAVED_RATES_KEY, JSON.stringify(all));
	} catch {
		// Full or blocked storage: this pair just won't have a saved copy.
	}
}
