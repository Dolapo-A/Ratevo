/**
 * Prerenders the landing page after `vite build`.
 *
 *   1. `vite build` writes dist/index.html (landing template) and dist/app/.
 *   2. `vite build --ssr src/landing/entry-server.js --outDir dist-ssr`
 *      builds the same React page for Node.
 *   3. This script renders it to HTML, puts that markup into #root and the
 *      SEO tags into <head> of dist/index.html, and writes robots.txt,
 *      sitemap.xml and llms.txt into dist/. dist/app/index.html only gets its
 *      link preview tags.
 *
 * The result is a plain static page: crawlers and AI bots that don't run
 * JavaScript read the whole thing, and the browser hydrates it.
 */
import { readFile, writeFile, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const ssrDir = path.join(root, "dist-ssr");

const entry = pathToFileURL(path.join(ssrDir, "entry-server.js")).href;
const { render, appHeadTags, headTags, robotsTxt, sitemapXml, llmsTxt, SITE_URL, SITE_URL_IS_VALID } = await import(entry);

const indexPath = path.join(dist, "index.html");
let html = await readFile(indexPath, "utf8");

const ROOT = '<div id="root"></div>';
const HEAD = "<!--landing-head-->";
if (!html.includes(ROOT) || !html.includes(HEAD)) {
	throw new Error(`prerender: dist/index.html is missing ${!html.includes(ROOT) ? ROOT : HEAD}`);
}

html = html.replace(HEAD, headTags()).replace(ROOT, `<div id="root">${render()}</div>`);
await writeFile(indexPath, html);

// The app page isn't prerendered; it only gets its link preview tags.
const appPath = path.join(dist, "app", "index.html");
const APP_HEAD = "<!--app-head-->";
const appHtml = await readFile(appPath, "utf8");
if (!appHtml.includes(APP_HEAD)) throw new Error(`prerender: dist/app/index.html is missing ${APP_HEAD}`);
await writeFile(appPath, appHtml.replace(APP_HEAD, appHeadTags()));

await writeFile(path.join(dist, "robots.txt"), robotsTxt());
await writeFile(path.join(dist, "sitemap.xml"), sitemapXml());
await writeFile(path.join(dist, "llms.txt"), llmsTxt());
await rm(ssrDir, { recursive: true, force: true });

console.log(`prerender: wrote dist/index.html, robots.txt, sitemap.xml, llms.txt for ${SITE_URL}`);
if (!SITE_URL_IS_VALID) {
	console.warn(`prerender: SITE_URL "${SITE_URL}" is not a valid https address; check VITE_SITE_URL.`);
}
