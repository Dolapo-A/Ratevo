import { useEffect, useState } from "react";
import { isSupportedCurrency } from "../config/supportedCurrencies";

/**
 * The page the visitor is on, read from the URL hash.
 *
 * A handful of pages do not justify a router dependency. A hash keeps each page
 * linkable, survives a refresh, and works with the browser's back button, with
 * no server configuration on Vercel.
 *
 *   #/                  Today, on the visitor's default pair
 *   #/pair/USD-NGN      Today, on that pair (shareable)
 *   #/pair/NGN-USD/90   ...over that period (one of config/periods.js)
 *   #/compare           Pair comparison
 *   #/rankings          Currency rankings
 *   #/alerts            Alerts
 *   #/account           Sign in, or the signed-in account
 *   #/account/create    Create an account
 *
 * `#rankings` (no slash) still works, so links shared before this change keep
 * landing where they used to.
 */
export const ROUTES = { home: "home", rankings: "rankings", compare: "compare", alerts: "alerts", account: "account" };

/** Periods a link may carry; the same list as config/periods.js. */
const LINK_PERIODS = new Set([1, 7, 30, 90, 180, 365]);

/**
 * Parses a hash into `{ route, pair, period }`. `pair` is `{ base, quote }` or
 * null; `period` is a whole number of days from a pair link, or null.
 *
 * A pair link with a code Ratevo doesn't have gives `unknown` instead of `pair`:
 * `{ base, quote, codes }`, where `codes` are the wrong ones. Nothing is requested
 * for it, because the API can only answer 400.
 */
export function parseHash(hash) {
	const path = String(hash || "").replace(/^#\/?/, "").split("?")[0];
	const [head, rest, days] = path.split("/");

	if (head === ROUTES.rankings) return { route: ROUTES.rankings, pair: null, period: null };
	if (head === ROUTES.compare) {
		// #/compare/USD-NGN,EUR-NGN/90: the pairs and period are optional.
		const pairs = String(rest || "")
			.toUpperCase()
			.split(",")
			.map((k) => k.split("-"))
			.filter(([b, q]) => isSupportedCurrency(b) && isSupportedCurrency(q) && b !== q)
			.map(([b, q]) => ({ base: b, quote: q }));
		const n = Number(days);
		return {
			route: ROUTES.compare,
			pair: null,
			period: LINK_PERIODS.has(n) ? n : null,
			pairs: pairs.length ? pairs : undefined,
		};
	}
	if (head === ROUTES.alerts) return { route: ROUTES.alerts, pair: null, period: null };
	if (head === ROUTES.account) {
		return { route: ROUTES.account, pair: null, period: null, view: rest === "create" ? "create" : "signin" };
	}

	if (head === "pair" && rest) {
		const [base = "", quote = ""] = readable(rest).toUpperCase().split("-").map((c) => c.trim().slice(0, 12));
		const codes = [...new Set([base, quote])].filter((c) => c && !isSupportedCurrency(c));
		if (codes.length) return { route: ROUTES.home, pair: null, period: null, unknown: { base, quote, codes } };
		if (base && quote && base !== quote) {
			const n = Number(days);
			return {
				route: ROUTES.home,
				pair: { base, quote },
				period: LINK_PERIODS.has(n) ? n : null,
			};
		}
	}

	return { route: ROUTES.home, pair: null, period: null };
}

/** The address as typed, or as it stands when its % codes are broken. */
function readable(text) {
	try {
		return decodeURIComponent(text);
	} catch {
		return text;
	}
}

function readLocation() {
	if (typeof window === "undefined") return { route: ROUTES.home, pair: null, period: null };
	return parseHash(window.location.hash);
}

let seq = 0;

/** The route and, on Today, the pair named in the URL (if any). */
export function useHashLocation() {
	const [location, setLocation] = useState(readLocation);

	useEffect(() => {
		const onChange = () => {
			// `seq` changes on every navigation, so following the same pair link
			// twice still re-applies it (after the visitor changed the period).
			const next = { ...readLocation(), seq: (seq += 1) };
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
	if (route === ROUTES.compare) return "#/compare";
	if (route === ROUTES.alerts) return "#/alerts";
	if (route === ROUTES.account) return "#/account";
	return "#/";
}

/** The sign-in page, or with "create" the create-account page. */
export function accountHref(view) {
	return view === "create" ? "#/account/create" : "#/account";
}

export function pairHref(base, quote, period) {
	return `#/pair/${base}-${quote}${LINK_PERIODS.has(period) ? `/${period}` : ""}`;
}

/**
 * Puts the pair on screen into the address bar without adding a history entry,
 * so typing through the currency picker doesn't fill the back button with every
 * pair the visitor glanced at. Does nothing off the Today page.
 */
export function replacePairInUrl(base, quote, period) {
	if (typeof window === "undefined" || !base || !quote || base === quote) return;
	const here = parseHash(window.location.hash);
	// An address with an unknown code stays as typed, beside the message about it.
	if (here.route !== ROUTES.home || here.unknown) return;
	const next = pairHref(base, quote, period);
	if (window.location.hash === next) return;
	window.history?.replaceState?.(null, "", next);
}
