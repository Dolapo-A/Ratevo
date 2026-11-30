import { useEffect, useState } from "react";

/**
 * The page the visitor is on, read from the URL hash.
 *
 * Two pages do not justify a router dependency. A hash keeps each page
 * linkable ("ratevo.app/#rankings"), survives a refresh, and works with the
 * browser's back button, with no server configuration on Vercel.
 */
export const ROUTES = { home: "home", rankings: "rankings" };

function readRoute() {
	if (typeof window === "undefined") return ROUTES.home;
	const hash = window.location.hash.replace(/^#\/?/, "");
	return hash === ROUTES.rankings ? ROUTES.rankings : ROUTES.home;
}

export function useHashRoute() {
	const [route, setRoute] = useState(readRoute);

	useEffect(() => {
		const onChange = () => {
			setRoute(readRoute());
			window.scrollTo?.(0, 0);
		};
		window.addEventListener("hashchange", onChange);
		return () => window.removeEventListener("hashchange", onChange);
	}, []);

	return route;
}

export function hrefFor(route) {
	return route === ROUTES.rankings ? "#rankings" : "#";
}
