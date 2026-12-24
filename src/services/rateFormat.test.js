import { describe, test, expect } from "vitest";

import { fmtRate, fmtRateChange, fmtRateLine, fmtPair, rateDecimals } from "./rateFormat";

/**
 * 100 or more: 2 decimals. 1 up to 100: 4 decimals. Below 1: 4 significant figures.
 * A pair's other figures follow today's rate, whatever their own size.
 */

describe("fmtRate", () => {
	test("follows the rule for each size of rate", () => {
		expect(fmtRate(1398.91711)).toBe("1,398.92"); // USD/NGN
		expect(fmtRate(1.0678102202)).toBe("1.0678"); // EUR/USD
		expect(fmtRate(1.19432)).toBe("1.1943"); // GBP/EUR
		expect(fmtRate(0.0057874)).toBe("0.005787"); // JPY/EUR
		expect(fmtRate(0.0007148)).toBe("0.0007148"); // NGN/USD
	});

	test("rates of exactly 1 and 100, and just either side", () => {
		expect(fmtRate(1)).toBe("1.0000");
		expect(fmtRate(1.0001)).toBe("1.0001");
		expect(fmtRate(0.9999)).toBe("0.9999");
		expect(fmtRate(100)).toBe("100.00");
		expect(fmtRate(100.01)).toBe("100.01");
		expect(fmtRate(99.9999)).toBe("99.9999");
	});

	test("a rate that rounds up to a boundary is written as the number it becomes", () => {
		expect(fmtRate(99.99999)).toBe("100.00");
		expect(fmtRate(0.99999)).toBe("1.0000");
		expect(fmtRate(0.0099999)).toBe("0.01000");
	});

	test("takes its decimals from today's rate when given one", () => {
		// EUR/USD: today's rate and the low must be distinguishable.
		expect(fmtRate(1.097318, 1.0678102202)).toBe("1.0973");
		// Either side of 100, and either side of 1.
		expect(fmtRate(99.5, 100.2)).toBe("99.50");
		expect(fmtRate(100.2, 99.5)).toBe("100.2000");
		expect(fmtRate(1.0012, 0.9987)).toBe("1.0012");
	});

	test("never prints a real level as zero, even far below today's rate", () => {
		expect(fmtRate(0.0012, 1200)).toBe("0.001200");
	});

	test("very small rates stay in plain digits", () => {
		expect(fmtRate(1e-9)).toBe("0.000000001000");
	});

	test("a genuine zero is zero, and anything that isn't a number is a dash", () => {
		expect(fmtRate(0)).toBe("0");
		for (const v of [NaN, Infinity, null, undefined, "not a number"]) expect(fmtRate(v)).toBe("—");
	});

	test("prints a minus sign for a negative value", () => {
		expect(fmtRate(-1.5)).toBe("−1.5000");
	});
});

describe("rateDecimals", () => {
	test("falls back to two when there is no rate", () => {
		expect(rateDecimals(null)).toBe(2);
		expect(rateDecimals(0)).toBe(2);
	});
});

describe("fmtRateChange", () => {
	test("uses the decimals of the rate it belongs to", () => {
		expect(fmtRateChange(-0.0243, 1.0678)).toBe("0.0243");
		expect(fmtRateChange(18.774, 1398.92)).toBe("18.77");
		expect(fmtRateChange(0.00001234, 0.0007148)).toBe("0.0000123");
	});

	test("is null when the change rounds to nothing", () => {
		expect(fmtRateChange(-0.00002738, 1.1943)).toBeNull();
		expect(fmtRateChange(0, 1.1943)).toBeNull();
		expect(fmtRateChange(null, 1.1943)).toBeNull();
	});
});

describe("fmtRateLine", () => {
	test("names the pair the rate belongs to", () => {
		expect(fmtRateLine("USD", "NGN", 1330.6356)).toBe("1 USD = 1,330.64 NGN");
	});

	test("withholds the whole line when either currency is unknown", () => {
		// A rate printed without its pair is not a measurement. This is the fix for
		// "1 undefined = 1330.64 undefined", which is what a one-frame gap between
		// two differently-keyed queries used to render.
		expect(fmtRateLine(undefined, "NGN", 1330.6356)).toBe("—");
		expect(fmtRateLine("USD", undefined, 1330.6356)).toBe("—");
		expect(fmtRateLine("", "NGN", 1330.6356)).toBe("—");
		expect(fmtRateLine("USD", "", 1330.6356)).toBe("—");
	});

	test("withholds it when the rate itself is unmeasured", () => {
		expect(fmtRateLine("USD", "NGN", null)).toBe("—");
		expect(fmtRateLine("USD", "NGN", NaN)).toBe("—");
	});
});

describe("fmtPair", () => {
	test("shows the direction of the pair", () => {
		expect(fmtPair("USD", "NGN")).toBe("USD → NGN");
	});

	test("refuses rather than printing an arrow between nothing", () => {
		expect(fmtPair(undefined, "NGN")).toBe("—");
		expect(fmtPair("USD", undefined)).toBe("—");
		expect(fmtPair("", "")).toBe("—");
	});
});