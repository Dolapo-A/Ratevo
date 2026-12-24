import { useEffect, useState } from "react";

/**
 * Whether a media query matches, kept up to date as the window resizes.
 *
 * Starts false and reads in an effect, like usePrefersReducedMotion, because
 * matchMedia does not exist during server rendering. `immediate` reads it for the
 * first render instead, for a page that is never server rendered and would
 * otherwise draw the wrong layout for a frame.
 */
export function useMediaQuery(query, { immediate = false } = {}) {
	const [matches, setMatches] = useState(() => immediate && Boolean(window.matchMedia?.(query).matches));

	useEffect(() => {
		if (typeof window === "undefined" || !window.matchMedia) return undefined;
		const list = window.matchMedia(query);
		setMatches(list.matches);
		const onChange = (event) => setMatches(event.matches);
		if (list.addEventListener) {
			list.addEventListener("change", onChange);
			return () => list.removeEventListener("change", onChange);
		}
		list.addListener(onChange);
		return () => list.removeListener(onChange);
	}, [query]);

	return matches;
}
