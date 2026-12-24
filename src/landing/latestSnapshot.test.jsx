import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import LandingPage from "./LandingPage";
import { fetchNewerSnapshot } from "./latestSnapshot";
import { onOneDate, snapshotProblems } from "./snapshotShape";
import { SNAPSHOT } from "./snapshot";
import { categoryRows } from "../features/rankings/rankingView";

const NEXT_DAY = "2099-01-02";

/** The stored snapshot as the API would send it on a later day, with one rate changed. */
function newer() {
	const s = structuredClone(SNAPSHOT);
	s.asOf = NEXT_DAY;
	s.rankings.endDate = NEXT_DAY;
	s.pairs.forEach((p) => {
		p.analytics.coverage.last = NEXT_DAY;
		delete p.insight;
	});
	s.pairs[0].analytics.currentRate = 1777.25;
	return s;
}

const answer = (body, ok = true) => ({ ok, status: ok ? 200 : 503, json: async () => body });
let respond;
beforeEach(() => {
	respond = () => answer({}, false);
	vi.stubGlobal("fetch", vi.fn(async (url) => respond(String(url))));
});
afterEach(() => vi.unstubAllGlobals());

describe("the landing page follows the newest snapshot", () => {
	it("swaps preview, pair list, score and rankings over together", async () => {
		respond = (url) => (url.includes("/api/homepage") ? answer(newer()) : answer({ insight: null }));
		const { container } = render(<LandingPage />);
		await waitFor(() => expect(container.querySelector("#pair-rate")).toHaveTextContent("1,777.25"));
		const lists = screen.getByRole("region", { name: /gained and which lost ground/ });
		const codes = within(lists).getAllByRole("row").slice(1).map((r) => r.getAttribute("data-code"));
		expect(codes).toEqual(categoryRows(newer().rankings.rows, { category: "gainers" }).slice(0, 10).map((r) => r.code));
	});

	it("keeps every stored figure when the newest can't be loaded", async () => {
		respond = () => {
			throw new TypeError("offline");
		};
		const { container } = render(<LandingPage />);
		// The summary is asked for on its own, so its place settles separately.
		const figures = () => ["#pair-rate", "[data-code]"].map((q) => [...container.querySelectorAll(q)].map((n) => n.textContent));
		const before = figures();
		await waitFor(() => expect(fetch).toHaveBeenCalled());
		await Promise.resolve();
		expect(figures()).toEqual(before);
		expect(before.flat().length).toBeGreaterThan(5);
		expect(container.querySelector("#pair-rate")).toHaveTextContent(/1 USD = [\d,.]+ NGN/);
	});

	it("ignores an answer that mixes days, is incomplete or is not newer", async () => {
		const mixed = newer();
		mixed.pairs[1].analytics.coverage.last = "2099-01-01";
		const incomplete = newer();
		incomplete.pairs[0].analytics.currentRate = null;
		for (const body of [mixed, incomplete, structuredClone(SNAPSHOT)]) {
			respond = () => answer(body);
			expect(await fetchNewerSnapshot(SNAPSHOT)).toBeNull();
		}
		respond = () => answer(newer());
		expect((await fetchNewerSnapshot(SNAPSHOT)).asOf).toBe(NEXT_DAY);
	});

	it("only shows an AI summary written from the same day's rates", async () => {
		const summary = (dataAsOf) => ({
			pair: "USD/NGN",
			period: 30,
			provenance: { dataAsOf },
			insight: { summary: "A fresh summary." },
		});
		respond = (url) => (url.includes("/api/homepage") ? answer(newer()) : answer(summary("2099-01-01")));
		const { container } = render(<LandingPage />);
		await waitFor(() => expect(container.querySelector("#pair-rate")).toHaveTextContent("1,777.25"));
		await waitFor(() => expect(container.querySelector("[data-insight-loading]")).toBeNull());
		expect(container.querySelector("[data-insight-summary]")).toBeNull();
	});
});

describe("one date per snapshot", () => {
	it("reports pairs and rankings from another day", () => {
		const s = newer();
		s.pairs[2].analytics.coverage.last = "2099-01-01";
		expect(snapshotProblems(s).join()).toMatch(/another day/);
		const r = newer();
		r.rankings.endDate = "2099-01-01";
		expect(snapshotProblems(r)).toContain("rankings are from another day than the pairs");
	});

	it("drops a late pair, and a summary written from another day's rates", () => {
		const [a, b, c] = newer().pairs;
		b.analytics.coverage.last = "2099-01-01";
		c.insight = { insight: { summary: "Old." }, provenance: { dataAsOf: "2099-01-01" } };
		const kept = onOneDate([a, b, c], NEXT_DAY);
		expect(kept).toHaveLength(2);
		expect(kept[1].insight).toBeNull();
	});
});
