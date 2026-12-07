/**
 * Old shared links keep working.
 *
 * The converter used to live at "/" and routed by hash ("/#rankings",
 * "/#/pair/USD-NGN"). The landing page now owns "/" and the converter lives at
 * "/app/", so any app-style hash arriving at "/" is sent on to "/app/" with the
 * query string and hash intact. The landing page's own anchors (such as "#how")
 * stay where they are.
 *
 * DUPLICATED on purpose: index.html carries an inline copy of this logic so the
 * redirect happens before the landing page paints (a module script would run
 * later and flash the landing page first). legacyRedirect.test.js runs that
 * inline copy against the same cases as this function, so the two cannot drift
 * apart silently. Change both together.
 */

/**
 * Section ids on the landing page. LandingPage takes its ids from here, and a
 * section's heading uses "<id>-title", which counts as an anchor too.
 * "pair-rate" and "full-picture" come from the app's PairHero and FullPicture,
 * which the landing page renders with stored figures.
 */
export const LANDING_ANCHORS = [
	"main",
	"hero",
	"check",
	"questions",
	"how",
	"gainers",
	"yours",
	"next",
	"faq",
	"start",
	"pair-rate",
	"full-picture",
	"globe",
	"dashboard",
	"dashboard-panel",
];

/** True when "#id" points at something on the landing page itself. */
export function isLandingAnchor(id) {
	// "tab-USD-NGN" and friends are the dashboard's pair tabs.
	if (/^tab-[A-Z]{3}-[A-Z]{3}$/.test(id)) return true;
	const section = id.replace(/-title$/, "");
	return LANDING_ANCHORS.indexOf(section) !== -1;
}

/**
 * @param {{ hash: string, search: string }} location
 * @returns {string | null} where to send the visitor, or null to stay put
 */
export function legacyRedirectTarget({ hash, search }) {
	if (!hash || hash === "#") return null;
	const id = hash.slice(1);
	if (id.charAt(0) !== "/" && isLandingAnchor(id)) return null;
	return "/app/" + (search || "") + hash;
}
