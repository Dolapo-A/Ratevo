import { describe, expect, test, vi } from "vitest";

// Fixed figures, so refreshing the IMF data can't change what these check.
vi.mock("../config/inflationData", () => ({
	INFLATION_EDITION: "October 2026",
	INFLATION_YEARS: [2025, 2026],
	INFLATION: {
		USD: [2.7, 3],
		EUR: [2.1, 2],
		NGN: [23, 15.6],
		GHS: [14.2, 4.8],
		BDT: [10, 8.7],
		LBP: [14.6, null],
	},
}));

const { isHighInflation, pastYearMove, peakInflation, quoteOrder, weakSide } = await import("./highInflation");

describe("which currencies are high-inflation", () => {
	test("10% or more in either year, never a guess when there is no figure", () => {
		expect(["NGN", "GHS", "BDT", "LBP"].every(isHighInflation)).toBe(true);
		expect(["USD", "EUR", "SYP"].some(isHighInflation)).toBe(false);
		expect(peakInflation("GHS")).toEqual({ pct: 14.2, year: 2025 });
	});
});

describe("quoting", () => {
	test("puts the high-inflation currency second, and leaves other pairs alone", () => {
		expect(quoteOrder("NGN", "USD")).toEqual({ base: "USD", quote: "NGN", flipped: true });
		expect(quoteOrder("USD", "NGN")).toEqual({ base: "USD", quote: "NGN", flipped: false });
		expect(quoteOrder("USD", "EUR").flipped).toBe(false);
		expect(quoteOrder("NGN", "").flipped).toBe(false);
	});

	test("between two of them, the one with higher inflation goes second", () => {
		expect(weakSide("NGN", "GHS")).toBe("NGN");
		expect(quoteOrder("NGN", "GHS").base).toBe("GHS");
		expect(quoteOrder("GHS", "NGN").base).toBe("GHS");
	});
});

describe("the past year", () => {
	test("is told from the high-inflation side whichever way the pair is quoted", () => {
		expect(pastYearMove("USD", "NGN", 25)).toEqual({ code: "NGN", against: "USD", pct: expect.closeTo(-20) });
		expect(pastYearMove("NGN", "USD", -20)).toEqual({ code: "NGN", against: "USD", pct: -20 });
	});

	test("is absent for other pairs or without a measured year", () => {
		expect(pastYearMove("USD", "EUR", 5)).toBeNull();
		expect(pastYearMove("USD", "NGN", null)).toBeNull();
	});
});
