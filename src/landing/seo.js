import { FAQ, PLANNED } from "./content";
import { SITE, SITE_URL, abs } from "./site";

/**
 * What crawlers read: head tags, JSON-LD, robots.txt, sitemap.xml and
 * llms.txt. All of it is built from site.js and content.js at build time by
 * scripts/prerender.mjs, so the FAQ in the JSON-LD is the FAQ on the page and
 * every absolute URL follows SITE_URL.
 */

const esc = (s) =>
	String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function jsonLd() {
	const org = { "@type": "Organization", "@id": abs("/#organization"), name: SITE.name, url: abs("/"), logo: abs("/logo.svg") };
	return {
		"@context": "https://schema.org",
		"@graph": [
			org,
			{
				"@type": "WebSite",
				"@id": abs("/#website"),
				name: SITE.name,
				url: abs("/"),
				description: SITE.description,
				publisher: { "@id": org["@id"] },
				inLanguage: "en",
			},
			{
				"@type": "WebApplication",
				"@id": abs("/app/#app"),
				name: SITE.name,
				url: abs(SITE.appPath),
				applicationCategory: "FinanceApplication",
				operatingSystem: "Any (web browser)",
				browserRequirements: "Requires JavaScript",
				description: SITE.description,
				isAccessibleForFree: true,
				offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
				publisher: { "@id": org["@id"] },
			},
			{
				"@type": "FAQPage",
				"@id": abs("/#faq"),
				mainEntity: FAQ.map((f) => ({
					"@type": "Question",
					name: f.q,
					acceptedAnswer: { "@type": "Answer", text: f.a },
				})),
			},
		],
	};
}

/** Tags injected into <head> of the built landing page. */
export function headTags() {
	const url = abs("/");
	const image = abs(SITE.shareImage);
	// "<" inside JSON-LD is escaped so no answer text can close the script tag.
	const ld = JSON.stringify(jsonLd()).replace(/</g, "\\u003c");
	return [
		`<link rel="canonical" href="${esc(url)}" />`,
		`<meta property="og:type" content="website" />`,
		`<meta property="og:site_name" content="${esc(SITE.name)}" />`,
		`<meta property="og:title" content="${esc(SITE.title)}" />`,
		`<meta property="og:description" content="${esc(SITE.description)}" />`,
		`<meta property="og:url" content="${esc(url)}" />`,
		`<meta property="og:image" content="${esc(image)}" />`,
		`<meta property="og:image:alt" content="The Ratevo logo" />`,
		`<meta name="twitter:card" content="summary" />`,
		`<meta name="twitter:title" content="${esc(SITE.title)}" />`,
		`<meta name="twitter:description" content="${esc(SITE.description)}" />`,
		`<meta name="twitter:image" content="${esc(image)}" />`,
		`<script type="application/ld+json">${ld}</script>`,
	].join("\n\t\t");
}

/** Search and AI crawlers are all welcome; this page exists to be read. */
export const CRAWLERS = [
	"*",
	"Googlebot",
	"Bingbot",
	"Google-Extended",
	"GPTBot",
	"OAI-SearchBot",
	"ChatGPT-User",
	"ClaudeBot",
	"Claude-User",
	"Claude-SearchBot",
	"PerplexityBot",
	"Perplexity-User",
	"Applebot",
	"Applebot-Extended",
	"CCBot",
];

export function robotsTxt() {
	const groups = CRAWLERS.map((ua) => `User-agent: ${ua}\nAllow: /`).join("\n\n");
	return `# Ratevo welcomes search engines and AI crawlers.\n${groups}\n\nSitemap: ${abs("/sitemap.xml")}\n`;
}

export function sitemapXml(lastmod = new Date().toISOString().slice(0, 10)) {
	const urls = [
		{ loc: abs("/"), priority: "1.0" },
		{ loc: abs(SITE.appPath), priority: "0.9" },
	];
	const body = urls
		.map((u) => `  <url>\n    <loc>${esc(u.loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`)
		.join("\n");
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/** A plain summary for language models, following the llms.txt convention. */
export function llmsTxt() {
	return `# Ratevo

> ${SITE.description}

Ratevo is a free web app. It needs no account, and saved pairs are kept on the visitor's own device.

## What Ratevo shows for each currency pair

- The conversion at today's mid-market rate, for 161 currencies.
- Where today's rate sits between the lowest and highest rate of recent weeks.
- Which way the rate is heading, and on how many days it rose.
- How much the rate usually moves in a day, in money terms.
- Unusual days: single days that moved far more than the pair normally does.
- The Ratevo Trend Score: 0 to 100, describing past movement only. It combines how far the rate moved (30%), whether it is speeding up or slowing down (25%), its direction (25%) and how steady it has been (20%).
- A short plain-language summary written by AI from the figures Ratevo measured. The AI does not add numbers of its own.
- Currency rankings: which currencies gained and lost against a chosen currency over a chosen period.

## How it works

Ratevo records mid-market rates once a day, so rates are daily, not live. It calculates every figure itself and says when data is missing instead of filling gaps. AI then puts those measured figures into plain words.

## Data source

Mid-market rates from ExchangeRate-API (${SITE.dataSource.url}).

## Not financial advice

Ratevo is for information only. It never moves money and never tells anyone to buy, sell or wait.

## Planned, not built yet

${PLANNED.map((p) => `- ${p.title}: ${p.body}`).join("\n")}

## Pages

- [Ratevo](${abs("/")}): what Ratevo is and answers to common questions.
- [Converter and rate analysis](${abs(SITE.appPath)}): the app itself.
- [Currency rankings](${abs(SITE.rankingsPath)})

## Common questions

${FAQ.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}
`;
}

export { SITE_URL };
