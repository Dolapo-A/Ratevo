import { describe, expect, it } from "vitest";
import { datelessInsight, stripDates } from "./dateless";

describe("stripDates", () => {
	it("takes 'on <date>' and 'set on <date>' out of a sentence", () => {
		expect(stripDates("between a low of 1345.87 on 2026-11-03 and a high of 1380.14 on 2026-11-24.")).toBe(
			"between a low of 1345.87 and a high of 1380.14.",
		);
		expect(stripDates("2.42% below the high of 1814.51 set on 2026-11-06.")).toBe("2.42% below the high of 1814.51.");
	});

	it("returns null when a date is still left, so half a sentence is never shown", () => {
		expect(stripDates("from 2025-12-06 to 2026-12-06")).toBeNull();
	});

	it("leaves text without dates alone", () => {
		expect(stripDates("rose 2.4% over 30 days")).toBe("rose 2.4% over 30 days");
		expect(stripDates(undefined)).toBeNull();
	});
});

describe("datelessInsight", () => {
	it("drops the as-of date, the history paragraph and any observation it can't clean", () => {
		const out = datelessInsight({
			provenance: { dataAsOf: "2026-12-06", model: "m" },
			insight: {
				summary: "Low of 1 on 2026-11-03.",
				keyObservations: ["Big move on 2026-11-20, rated high.", "Seen from 2026-11-01 to 2026-11-30."],
				historicalContext: "353 observations from 2025-12-06 to 2026-12-06.",
			},
		});
		expect(out.provenance).toEqual({ dataAsOf: null, model: "m" });
		expect(out.insight.summary).toBe("Low of 1.");
		expect(out.insight.keyObservations).toEqual(["Big move, rated high."]);
		expect(out.insight.historicalContext).toBeNull();
	});

	it("passes through a response with no insight", () => {
		const r = { insight: null, insightUnavailable: "x" };
		expect(datelessInsight(r)).toBe(r);
	});
});
