import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { keepValidPairs, pairProblems, snapshotProblems, stableStringify } from "./snapshotShape";
import { SNAPSHOT } from "./snapshot";
import fixture from "./__fixtures__/snapshot.fixture.json";

const clone = (v) => JSON.parse(JSON.stringify(v));

describe("landing snapshot", () => {
	it("the stored snapshot and the fixture are both valid", () => {
		expect(snapshotProblems(SNAPSHOT)).toEqual([]);
		expect(snapshotProblems(fixture)).toEqual([]);
	});

	it("rejects a snapshot with no pairs or no rankings", () => {
		const noPairs = clone(fixture);
		noPairs.pairs = [];
		expect(snapshotProblems(noPairs)).toContain("pairs is empty");

		const noRows = clone(fixture);
		noRows.rankings.rows = [];
		expect(snapshotProblems(noRows)).toContain("rankings.rows is missing or too short");

		expect(snapshotProblems(null)).toEqual(["snapshot is not an object"]);
	});

	it("checks each pair on its own", () => {
		const p = clone(fixture.pairs[0]);
		expect(pairProblems(p)).toEqual([]);
		expect(pairProblems({ ...p, analytics: { ...p.analytics, currentRate: null } })).toContain("USD-NGN: currentRate is not a number");
		expect(pairProblems({ ...p, quote: "GBP" })).toContain("USD-GBP: analytics is for a different pair");
		expect(pairProblems({ ...p, history: { data: [] } })).toContain("USD-NGN: history.data is missing or has a bad point");
		// No AI summary is allowed: the app's card says it is unavailable.
		expect(pairProblems({ ...p, insight: null })).toEqual([]);
	});

	it("drops bad pairs and keeps the good ones", () => {
		const good = clone(fixture.pairs.slice(0, 3));
		const bad = { ...clone(fixture.pairs[3]), analytics: null };
		const { kept, dropped } = keepValidPairs([...good, bad]);
		expect(kept.map((p) => `${p.base}-${p.quote}`)).toEqual(good.map((p) => `${p.base}-${p.quote}`));
		expect(dropped).toHaveLength(1);
		expect(dropped[0].pair).toBe(`${bad.base}-${bad.quote}`);
	});

	it("stores ten pairs, each with 30 days of history for the sparklines", () => {
		expect(fixture.pairs).toHaveLength(10);
		fixture.pairs.forEach((p) => expect(p.history.data.length).toBeGreaterThan(20));
	});

	it("writes keys in a stable order", () => {
		expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe('{\n  "a": {\n    "c": 3,\n    "d": 2\n  },\n  "b": 1\n}\n');
	});

	it("keeps the stored file when the API cannot be reached, and does not fail the build", () => {
		const file = resolve(process.cwd(), "src/landing/data/snapshot.json");
		const before = readFileSync(file, "utf8");
		const out = execFileSync(process.execPath, ["scripts/landing-snapshot.mjs"], {
			env: { ...process.env, VITE_RATEVO_API_URL: "http://127.0.0.1:9" },
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
		});
		expect(out).toBe("");
		expect(readFileSync(file, "utf8")).toBe(before);
	});
});
