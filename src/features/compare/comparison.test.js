import { describe, expect, test } from "vitest";
import { buildComparison, compareHref, fmtValue, startingPairs } from "./comparison";

const series = (base, quote, values, from = "2026-11-01") =>
	values.map((v, i) => {
		const d = new Date(Date.parse(`${from}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10);
		return { date: d, value: v };
	}).filter((p) => p.value !== null);

describe("buildComparison", () => {
	const ngn = { base: "USD", quote: "NGN", data: series("USD", "NGN", [1400, 1414, 1428, 1442]) };
	const gbp = { base: "EUR", quote: "GBP", data: series("EUR", "GBP", [0.85, 0.85, 0.8415, 0.867]) };

	test("rebases very different rates to % change from one shared start", () => {
		const c = buildComparison([ngn, gbp], { mode: "change" });
		expect(c.baseline).toBe("2026-11-01");
		expect(c.end).toBe("2026-11-04");
		expect(c.points[0]["USD-NGN"]).toBe(0);
		expect(c.points[0]["EUR-GBP"]).toBe(0);
		expect(c.points[3]["USD-NGN"]).toBeCloseTo(3, 10);
		expect(c.points[3]["EUR-GBP"]).toBeCloseTo(2, 10);
	});

	test("index mode starts every line at 100", () => {
		const c = buildComparison([ngn, gbp], { mode: "index" });
		expect(c.points[0]["USD-NGN"]).toBe(100);
		expect(c.points[3]["USD-NGN"]).toBeCloseTo(103, 10);
		expect(c.series.find((s) => s.key === "EUR-GBP").endValue).toBeCloseTo(102, 10);
	});

	test("the baseline is the first day every pair has a rate, not each line's own first day", () => {
		const late = { base: "USD", quote: "JPY", data: series("USD", "JPY", [null, 150, 153, 151.5]) };
		const c = buildComparison([ngn, late]);
		expect(c.baseline).toBe("2026-11-02");
		expect(c.points[0]["USD-NGN"]).toBe(0);
		expect(c.points[0]["USD-JPY"]).toBe(0);
		// NGN is measured from 2 Nov (1414), not 1 Nov.
		expect(c.points[2]["USD-NGN"]).toBeCloseTo((1442 / 1414 - 1) * 100, 10);
	});

	test("a missing day stays missing and is reported as a gap", () => {
		const holey = { base: "USD", quote: "EUR", data: series("USD", "EUR", [0.9, null, 0.91, 0.92]) };
		const c = buildComparison([ngn, holey]);
		expect(c.points[1]["USD-EUR"]).toBeNull();
		expect(c.points[1]["USD-NGN"]).not.toBeNull();
		expect(c.gaps).toEqual([{ from: "2026-11-02", to: "2026-11-02", shadeFrom: "2026-11-01", shadeTo: "2026-11-03" }]);
		const eur = c.series.find((s) => s.key === "USD-EUR");
		expect(eur.recorded).toBe(3);
		expect(eur.expected).toBe(4);
	});

	test("ignores observations before the window start", () => {
		const withWindow = { ...ngn, window: { from: "2026-11-02", to: "2026-11-04" } };
		const c = buildComparison([withWindow, gbp]);
		expect(c.baseline).toBe("2026-11-02");
	});

	test("flags a baseline that sits well after the window start", () => {
		const late = { base: "USD", quote: "JPY", window: { from: "2026-10-20" }, data: series("USD", "JPY", [150, 151]) };
		const c = buildComparison([late], { days: 30 });
		expect(c.baselineShifted).toBe(true);
	});

	test("no shared day means no baseline, rather than a misleading chart", () => {
		const a = { base: "USD", quote: "NGN", data: series("USD", "NGN", [1400, null]) };
		const b = { base: "USD", quote: "EUR", data: series("USD", "EUR", [null, 0.9]) };
		expect(buildComparison([a, b]).baseline).toBeNull();
	});
});

describe("helpers", () => {
	test("fmtValue", () => {
		expect(fmtValue(3.1, "change")).toBe("+3.10%");
		expect(fmtValue(-1.2, "change")).toBe("−1.20%");
		expect(fmtValue(103.1, "index")).toBe("103.10");
		expect(fmtValue(null, "change")).toBe("—");
	});

	test("startingPairs uses saved pairs and always gives at least two", () => {
		expect(startingPairs([])).toEqual([
			{ base: "USD", quote: "EUR" },
			{ base: "USD", quote: "GBP" },
		]);
		const saved = ["USD-NGN", "GBP-NGN", "EUR-NGN", "CAD-NGN", "AUD-NGN"].map((k) => {
			const [base, quote] = k.split("-");
			return { base, quote };
		});
		expect(startingPairs(saved)).toHaveLength(4);
	});

	test("compareHref", () => {
		expect(compareHref([{ base: "USD", quote: "NGN" }, { base: "EUR", quote: "NGN" }], 90)).toBe(
			"#/compare/USD-NGN,EUR-NGN/90"
		);
	});
});
