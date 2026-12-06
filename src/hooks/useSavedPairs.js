import { useCallback, useEffect, useState } from "react";
import { STORAGE_KEY, addPair, hasPair, loadPairs, removePair, savePairs } from "../services/savedPairs";

/**
 * "Your currencies": the pairs this visitor keeps, stored on the device.
 *
 * `isFirstVisit` is true until something has been saved, so the page can seed
 * the list with the pair the visitor first looks at instead of showing an empty
 * sidebar. Changes in another tab are picked up through the storage event.
 */
export function useSavedPairs() {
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
