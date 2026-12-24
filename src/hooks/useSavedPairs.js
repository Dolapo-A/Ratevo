import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { STORAGE_KEY, MAX_PAIRS, addPair, clearPairs, hasPair, loadPairs, removePair, savePairs } from "../services/savedPairs";
import {
	addAccountPair,
	fetchAccountPairs,
	importAccountPairs,
	pairsToImport,
	removeAccountPair,
} from "../services/accountPairs";
import { readPendingAction, setPendingAction, takePendingPair } from "../services/pendingAction";
import { EVENTS, track } from "../services/track";
import { pairHref, hrefFor, parseHash, ROUTES } from "./useHashRoute";
import { useAuth } from "../auth/useAuth";
import { supabase } from "../services/supabaseClient";

/**
 * "Your currencies": the pairs a visitor keeps.
 *
 * Where they live depends on accounts (`mode`):
 *
 *   "account"  signed in: the Supabase `saved_pairs` table, on every device.
 *   "guest"    accounts are on but nobody is signed in: there is no list.
 *              Saving asks them to sign in first, then saves for them.
 *   "device"   accounts aren't configured in this build: the old
 *              on-device list in localStorage, unchanged.
 *
 * On the first sign-in on a browser, pairs that were saved on it before
 * accounts existed are copied into the account and the local copy is cleared.
 * `localCount` tells a guest how many such pairs are waiting.
 *
 * `notice` is what happened to the pair a guest pressed Save on, once they are
 * signed in: `{ kind: "saved" | "already" | "failed" | "full", pair }`. A pair that
 * couldn't be saved stays waiting, so `retrySave` (or a refresh) can finish it.
 */
export function useSavedPairs({ client = supabase } = {}) {
	const auth = useAuth();
	const device = useDevicePairs();
	const mode = auth.status === "disabled" ? "device" : auth.status === "signedIn" ? "account" : "guest";
	const userId = auth.user?.id ?? null;

	const [account, setAccount] = useState({ userId: null, pairs: [], loading: false });
	const pairsRef = useRef(account.pairs);
	pairsRef.current = account.pairs;
	const [notice, setNotice] = useState(null);
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		if (mode !== "account" || !client) return undefined;
		let active = true;
		setAccount({ userId, pairs: [], loading: true });

		(async () => {
			const loaded = await fetchAccountPairs(client);
			if (!active) return;
			// The pair a guest pressed Save on before signing in. It stays stored until
			// it is saved, so nothing is lost if this doesn't work.
			const pending = readPendingAction()?.pair ?? null;
			if (loaded.error) {
				if (pending) setNotice({ kind: "failed", pair: pending });
				else toast.error("Couldn't load your saved pairs. Refresh the page to try again.");
				setAccount({ userId, pairs: [], loading: false });
				return;
			}
			let pairs = loaded.pairs;

			// Pairs saved on this browser before signing in.
			const rows = pairsToImport(pairs, loadPairs() ?? []);
			const imported = rows.length ? await importAccountPairs(client, rows) : { error: null };
			if (!active) return;
			if (!imported.error) {
				pairs = [...pairs, ...rows.map(({ base, quote }) => ({ base, quote }))];
				clearPairs();
			}

			if (pending) {
				let kind = "saved";
				if (hasPair(loaded.pairs, pending)) kind = "already";
				else if (!hasPair(pairs, pending)) {
					if (pairs.length >= MAX_PAIRS) kind = "full";
					else {
						const saved = await addAccountPair(client, pending, pairs.length);
						if (!active) return;
						if (saved.error) kind = "failed";
						else pairs = [...pairs, pending];
					}
				}
				if (kind !== "failed") takePendingPair();
				if (kind === "saved") track(EVENTS.pairSaved, { pair: `${pending.base}-${pending.quote}`, state: "after sign-in" });
				setNotice({ kind, pair: pending });
			}

			setAccount({ userId, pairs, loading: false });
		})();

		return () => {
			active = false;
		};
	}, [mode, userId, client, attempt]);

	const retrySave = useCallback(() => {
		// Stored again, so the 30 minutes start from this press.
		if (notice) setPendingAction({ pair: notice.pair });
		setNotice(null);
		setAttempt((n) => n + 1);
	}, [notice]);

	const dismissNotice = useCallback(() => {
		takePendingPair();
		setNotice(null);
	}, []);

	const accountAdd = useCallback(
		async (pair) => {
			const before = pairsRef.current;
			const next = addPair(before, pair);
			if (next === before) return;
			setAccount((a) => ({ ...a, pairs: next }));
			const { error } = await addAccountPair(client, pair, before.length);
			if (error) {
				setAccount((a) => ({ ...a, pairs: removePair(a.pairs, pair) }));
				toast.error(`Couldn't save ${pair.base} → ${pair.quote}. Check your connection and try again.`);
			} else {
				track(EVENTS.pairSaved, { pair: `${pair.base}-${pair.quote}`, state: "signed in" });
			}
		},
		[client]
	);

	const accountRemove = useCallback(
		async (pair) => {
			const before = pairsRef.current;
			setAccount((a) => ({ ...a, pairs: removePair(a.pairs, pair) }));
			const { error } = await removeAccountPair(client, pair);
			if (error) {
				setAccount((a) => ({ ...a, pairs: before }));
				toast.error(`Couldn't remove ${pair.base} → ${pair.quote}. Check your connection and try again.`);
			}
		},
		[client]
	);

	// A guest's Save: remember the pair, the typed amount and the page (with its
	// period, when the address has one), then go and sign in.
	const guestAdd = useCallback((pair, { amount = null } = {}) => {
		const here = parseHash(window.location.hash).pair;
		const onPair = here && here.base === pair.base && here.quote === pair.quote;
		setPendingAction({ pair, amount, returnTo: onPair ? window.location.hash : pairHref(pair.base, pair.quote) });
		window.location.hash = hrefFor(ROUTES.account);
	}, []);

	if (mode === "device") return { mode, loading: false, localCount: 0, notice: null, retrySave, dismissNotice, ...device };

	if (mode === "guest") {
		return {
			mode,
			loading: auth.status === "loading",
			pairs: [],
			// Read fresh: the list is cleared once it has been copied into an account.
			localCount: (loadPairs() ?? []).length,
			isFirstVisit: false,
			add: guestAdd,
			remove: () => {},
			has: () => false,
			notice: null,
			retrySave,
			dismissNotice,
		};
	}

	const ready = account.userId === userId && !account.loading;
	return {
		mode,
		loading: !ready,
		pairs: ready ? account.pairs : [],
		localCount: 0,
		isFirstVisit: false,
		add: accountAdd,
		remove: accountRemove,
		has: (pair) => hasPair(account.pairs, pair),
		notice,
		retrySave,
		dismissNotice,
	};
}

/**
 * The on-device list: localStorage, with changes from other tabs picked up
 * through the storage event. `isFirstVisit` is true until something has been
 * saved, so (without accounts) the page can seed the list with the first pair
 * the visitor looks at.
 */
function useDevicePairs() {
	const [stored] = useState(() => loadPairs());
	const [pairs, setPairs] = useState(() => stored ?? []);
	const [isFirstVisit, setIsFirstVisit] = useState(stored === null);

	useEffect(() => {
		const onStorage = (event) => {
			if (event.key !== STORAGE_KEY) return;
			setPairs(loadPairs() ?? []);
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, []);

	const update = useCallback((fn) => {
		setPairs((current) => {
			const next = fn(current);
			if (next !== current) savePairs(next);
			return next;
		});
		setIsFirstVisit(false);
	}, []);

	const add = useCallback((pair) => update((list) => addPair(list, pair)), [update]);
	const remove = useCallback((pair) => update((list) => removePair(list, pair)), [update]);
	const has = useCallback((pair) => hasPair(pairs, pair), [pairs]);

	return { pairs, add, remove, has, isFirstVisit };
}
