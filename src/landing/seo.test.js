import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import LandingPage from "./LandingPage";
import { FAQ } from "./content";
import { CRAWLERS, appHeadTags, headTags, jsonLd, llmsTxt, robotsTxt, sitemapXml } from "./seo";
import { SITE, SITE_URL } from "./site";
import { SNAPSHOT } from "./snapshot";
import { fmtRate } from "../services/rateFormat";

describe("prerendered landing page and crawler files", () => {
	it("renders the whole page to HTML without a browser", () => {
		const html = renderToString(createElement(LandingPage));
		expect(html).toContain("Understand the world&#x27;s currencies.");
		expect(html).toContain("Questions people ask");
		FAQ.forEach(({ a }) => expect(html).toContain(a.slice(0, 40).replace(/'/g, "&#x27;")));
	});

	it("prerenders every stored pair's name and rate", () => {
		const html = renderToString(createElement(LandingPage));
		SNAPSHOT.pairs.forEach((p) => {
			expect(html).toContain(`${p.base} to ${p.quote}`);
			expect(html).toContain(fmtRate(p.analytics.currentRate));
		});
		expect(html).not.toMatch(/\d{4}-\d{2}-\d{2}|Rates as of|\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/);
	});

	it("puts the visible FAQ into FAQPage JSON-LD, word for word", () => {
		const faq = jsonLd()["@graph"].find((n) => n["@type"] === "FAQPage");
		expect(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(FAQ.map((f) => [f.q, f.a]));
	});

	it("describes the site, the organisation and the app", () => {
		const types = jsonLd()["@graph"].map((n) => n["@type"]);
		expect(types).toEqual(expect.arrayContaining(["WebSite", "Organization", "WebApplication", "FAQPage"]));
	});

	it("builds every absolute URL from SITE_URL", () => {
		const head = headTags();
		expect(head).toContain(`<link rel="canonical" href="${SITE_URL}/" />`);
		expect(head).toContain(`<meta property="og:url" content="${SITE_URL}/" />`);
		expect(head).toContain(`<meta property="og:image" content="${SITE_URL}/share-image.png" />`);
		expect(head).not.toContain("</script><");
		expect(sitemapXml()).toContain(`<loc>${SITE_URL}/</loc>`);
		expect(sitemapXml()).toContain(`<loc>${SITE_URL}/app/</loc>`);
		expect(robotsTxt()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
		expect(llmsTxt()).toContain(`${SITE_URL}/app/`);
	});

	it("shares a 1200 x 630 picture that exists, on both pages", () => {
		const png = readFileSync(`public${SITE.shareImage}`);
		expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
		[headTags(), appHeadTags()].forEach((head) => {
			expect(head).toContain(`<meta property="og:image" content="${SITE_URL}${SITE.shareImage}" />`);
			expect(head).toContain('<meta name="twitter:card" content="summary_large_image" />');
		});
		expect(appHeadTags()).toContain(`<meta property="og:url" content="${SITE_URL}/app/" />`);
	});

	it("shares the app page under its own title and description", () => {
		const html = readFileSync("app/index.html", "utf8");
		expect(html).toContain(`<title>${SITE.appTitle}</title>`);
		expect(html).toContain(`content="${SITE.appDescription}"`);
		expect(html).toContain("<!--app-head-->");
	});

	it("allows search engines and AI crawlers", () => {
		const robots = robotsTxt();
		["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"].forEach((bot) => expect(CRAWLERS).toContain(bot));
		CRAWLERS.forEach((bot) => expect(robots).toContain(`User-agent: ${bot}\nAllow: /`));
		expect(robots).not.toMatch(/Disallow/);
	});

	it("tells language models it is not financial advice and credits the data source", () => {
		const text = llmsTxt();
		expect(text).toMatch(/^# Ratevo/);
		expect(text).toContain("Not financial advice");
		expect(text).toContain("ExchangeRate-API");
		expect(text).not.toContain("—");
	});
});

describe("site address", () => {
	it("defaults to the live domain", () => {
		expect(SITE_URL).toBe("https://www.ratevo.app");
		expect(headTags()).toContain('<link rel="canonical" href="https://www.ratevo.app/" />');
	});
});
