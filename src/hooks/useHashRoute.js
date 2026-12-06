import { useEffect, useState } from "react";

/**
 * The page the visitor is on, read from the URL hash.
 *
 * A handful of pages do not justify a router dependency. A hash keeps each page
 * linkable, survives a refresh, and works with the browser's back button, with
 * no server configuration on Vercel.
 *
 *   #/                  Today, on the visitor's default pair
 *   #/pair/USD-NGN      Today, on that pair (shareable)
 *   #/rankings          Currency rankings
 *   #/alerts            Alerts
 *
 * `#rankings` (no slash) still works, so links shared before this change keep
 * landing where they used to.
 */
export const ROUTES = { home: "home", rankings: "rankings", alerts: "alerts" };

const CODE = /^[A-Z]{3}$/;

/** Parses a hash into `{ route, pair }`. `pair` is `{ base, quote }` or null. */
export function parseHash(hash) {
	const path = String(hash || "").replace(/^#\/?/, "");
	const [head, rest] = path.split("/");

	if (head === ROUTES.rankings) return { route: ROUTES.rankings, pair: null };
	if (head === ROUTES.alerts) return { route: ROUTES.alerts, pair: null };

	if (head === "pair" && rest) {
		const [base, quote] = rest.toUpperCase().split("-");
		if (CODE.test(base || "") && CODE.test(quote || "") && base !== quote) {
			return { route: ROUTES.home, pair: { base, quote } };
		}
	}

	return { route: ROUTES.home, pair: null };
}

function readLocation() {
	if (typeof window === "undefined") return { route: ROUTES.home, pair: null };
	return parseHash(window.location.hash);
}

/** The route and, on Today, the pair named in the URL (if any). */
export function useHashLocation() {
	const [location, setLocation] = useState(readLocation);

	useEffect(() => {
		const onChange = () => {
			const next = readLocation();
			setLocation((prev) => {
				// Switching pairs keeps the scroll position; changing page resets it.
				if (prev.route !== next.route) window.scrollTo?.(0, 0);
				return next;
			});
		};
		window.addEventListener("hashchange", onChange);
		return () => window.removeEventListener("hashchange", onChange);
	}, []);

	return location;
}

/** Just the route name, for components that don't care about the pair. */
export function useHashRoute() {
	return useHashLocation().route;
}

export function hrefFor(route) {
	if (route === ROUTES.rankings) return "#/rankings";
	if (route === ROUTES.alerts) return "#/alerts";
	return "#/";
}

export function pairHref(base, quote) {
	return `#/pair/${base}-${quote}`;
}

/**
 * Puts the pair on screen into the address bar without adding a history entry,
 * so typing through the currency picker doesn't fill the back button with every
 * pair the visitor glanced at. Does nothing off the Today page.
 */
export function replacePairInUrl(base, quote) {
	if (typeof window === "undefined" || !base || !quote || base === quote) return;
	if (parseHash(window.location.hash).route !== ROUTES.home) return;
	const next = pairHref(base, quote);
	if (window.location.hash === next) return;
	window.history?.replaceState?.(null, "", next);
}
