import { createElement } from "react";
import { renderToString } from "react-dom/server";
import LandingPage from "./LandingPage";

/**
 * The server entry used only at build time. `npm run build` builds this with
 * Vite's SSR mode into dist-ssr/, and scripts/prerender.mjs calls render() to
 * write the landing page's full HTML into dist/index.html. Nothing here runs
 * on a server in production: the output is a static file.
 */
export function render() {
	return renderToString(createElement(LandingPage));
}

export { appHeadTags, headTags, robotsTxt, sitemapXml, llmsTxt } from "./seo";
export { SITE_URL, SITE_URL_IS_VALID } from "./site";
