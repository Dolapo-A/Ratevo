/**
 * The one place the site's public address lives. Every absolute URL the build
 * writes follows it: the canonical link, og:url, og:image, the JSON-LD,
 * sitemap.xml, robots.txt's Sitemap line and llms.txt.
 *
 * VITE_SITE_URL overrides it (for example on a preview deployment).
 */
const DEFAULT_SITE_URL = "https://www.ratevo.app";

export const SITE_URL = String(import.meta.env?.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");

/** True when SITE_URL is a usable absolute https address. */
export const SITE_URL_IS_VALID = /^https:\/\/[^\s/]+\.[^\s/]+$/.test(SITE_URL);

/** Absolute URL for a path on this site, e.g. abs("/app/"). */
export function abs(path = "/") {
	return SITE_URL + (path.startsWith("/") ? path : `/${path}`);
}

export const SITE = {
	name: "Ratevo",
	title: "Ratevo: understand the world's currencies",
	description:
		"Ratevo converts between 161 currencies and tells you in plain words how today's rate compares with recent weeks, which way it's heading, how much it usually moves and whether anything unusual has happened.",
	// 1200 x 630, the size link previews expect. A new picture needs a new file
	// name, because chat apps and social sites keep the old one for days.
	shareImage: "/share-image.png",
	shareImageAlt: "Understand the world's currencies, beside a globe with a line joining USD and NGN",
	appPath: "/app/",
	// The same words as <title> and the description in app/index.html.
	appTitle: "Ratevo: convert 161 currencies and see how the rate has moved",
	appDescription:
		"Convert between 161 currencies at daily indicative rates, then see how high or low the rate is, which way it's been heading, how much it swings and its Ratevo Trend Score.",
	rankingsPath: "/app/#/rankings",
	alertsPath: "/app/#/alerts",
	dataSource: { name: "ExchangeRate-API", url: "https://www.exchangerate-api.com" },
};
