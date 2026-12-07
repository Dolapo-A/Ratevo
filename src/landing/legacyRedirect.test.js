import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { render } from "@testing-library/react";
import { createElement } from "react";
import LandingPage from "./LandingPage";
import fixture from "./__fixtures__/snapshot.fixture.json";
import { LANDING_ANCHORS, isLandingAnchor, legacyRedirectTarget } from "./legacyRedirect";

const CASES = [
	// [hash, search, expected target]
	["", "", null],
	["#", "", null],
	["#how", "", null],
	["#faq", "", null],
	["#main", "", null],
	["#how-title", "", null],
	["#rankings", "", "/app/#rankings"], // old rankings links must reach the app
	["#alerts", "", "/app/#alerts"],
	["#/", "", "/app/#/"],
	["#/rankings", "", "/app/#/rankings"],
	["#/alerts", "", "/app/#/alerts"],
	["#/pair/USD-NGN", "", "/app/#/pair/USD-NGN"],
	["#/how", "", "/app/#/how"],
	["#tab-USD-NGN", "", null],
	["#globe", "", null],
	["#full-picture", "", null], // the app's FullPicture is on the landing page too
	["#/pair/USD-NGN", "?ref=share", "/app/?ref=share#/pair/USD-NGN"],
];

/** Runs the inline <script id="legacy-redirect"> from index.html (tests run from the repo root). */
function runInlineScript(hash, search) {
	const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
	const code = html.match(/<script id="legacy-redirect">([\s\S]*?)<\/script>/)[1];
	let target = null;
	const location = { hash, search, replace: (url) => (target = url) };
	new Function("window", code)({ location });
	return target;
}

describe("legacy link redirect", () => {
	it.each(CASES)("hash %j search %j goes to %j", (hash, search, expected) => {
		expect(legacyRedirectTarget({ hash, search })).toBe(expected);
	});

	it.each(CASES)("the inline script in index.html agrees for %j %j", (hash, search, expected) => {
		expect(runInlineScript(hash, search)).toBe(expected);
	});

	it("the inline script lists the same anchors", () => {
		const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
		const list = JSON.parse(html.match(/var a = (\[[^\]]*\]);/)[1]);
		expect(list).toEqual(LANDING_ANCHORS);
	});

	it("knows every id the landing page renders", () => {
		const { container } = render(createElement(LandingPage, { snapshot: fixture }));
		// React useId() ids (":r1:") label controls and are never linked to.
		// SVG gradient ids are paint references, not places a link can point to.
		const ids = [...container.querySelectorAll("[id]")]
			.filter((el) => !el.closest("defs"))
			.map((el) => el.id)
			.filter((id) => !id.startsWith(":"));
		expect(ids.length).toBeGreaterThan(5);
		ids.forEach((id) => expect(isLandingAnchor(id), `#${id} would be redirected to the app`).toBe(true));
	});
});
