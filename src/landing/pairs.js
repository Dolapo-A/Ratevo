/**
 * The pairs the landing page shows. The first one is the pair the page opens on.
 * Used by the build script (scripts/landing-snapshot.mjs) and by the browser when
 * it asks for a newer snapshot, so both always want the same set. Plain
 * JavaScript with no imports, so Node can run it directly.
 */
export const PAIRS = [
	"USD-NGN",
	"GBP-NGN",
	"EUR-NGN",
	"USD-GHS",
	"USD-KES",
	"USD-ZAR",
	"EUR-USD",
	"GBP-USD",
	"USD-JPY",
	"USD-INR",
];
