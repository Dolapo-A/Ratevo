import { useEffect, useState } from "react";

/**
 * Whether a media query matches, kept up to date as the window resizes.
 *
 * Starts false and reads in an effect, like usePrefersReducedMotion, because
 * matchMedia does not exist during server rendering.
 */
export function useMediaQuery(query) {
	const [matches, setMatches] = useState(false);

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
