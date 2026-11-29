import { describe, test, expect } from "vitest";
import { barScale, barWidth, fmtChange, isExtreme, medianChange, viewRows } from "./rankingView";
import { regionOf } from "../../config/currencyRegions";

// Strongest first, as the API sends them.
const ROWS = [
	{ rank: 1, code: "UGX", name: "Ugandan Shilling", changePct: 4.96 },
	{ rank: 2, code: "EUR", name: "Euro", changePct: 1.2 },
	{ rank: 3, code: "USD", name: "US Dollar", isBase: true, changePct: null },
	{ rank: 4, code: "NGN", name: "Nigerian Naira", changePct: -1.24 },
	{ rank: 5, code: "COP", name: "Colombian Peso", changePct: -11.49 },
];

describe("viewRows", () => {
	test("puts the weakest first by default and leaves out the comparison currency", () => {
		expect(viewRows(ROWS).map((r) => r.code)).toEqual(["COP", "NGN", "EUR", "UGX"]);
	});

	test("can put the strongest first", () => {
		expect(viewRows(ROWS, { order: "strongest" }).map((r) => r.code)).toEqual([
			"UGX",
			"EUR",
			"NGN",
			"COP",
		]);
	});

	test("filters by region", () => {
		expect(viewRows(ROWS, { region: "africa" }).map((r) => r.code)).toEqual(["NGN", "UGX"]);
	});

	test("searches code and name, ignoring case", () => {
		expect(viewRows(ROWS, { search: "naira" }).map((r) => r.code)).toEqual(["NGN"]);
		expect(viewRows(ROWS, { search: " eur " }).map((r) => r.code)).toEqual(["EUR"]);
		expect(viewRows(ROWS, { search: "zzz" })).toEqual([]);
	});
});

describe("bar scaling", () => {
	test("ignores extreme moves so one outlier does not flatten every bar", () => {
		const scale = barScale([...ROWS, { rank: 6, code: "SYP", changePct: 8931 }]);
		expect(scale).toBe(11.49);
		expect(barWidth(8931, scale)).toBe(100);
		expect(barWidth(-11.49, scale)).toBe(100);
		expect(Math.round(barWidth(4.96, scale))).toBe(43);
	});

	test("never divides by zero on a flat table", () => {
		expect(barScale([{ changePct: 0 }])).toBe(0.5);
	});
});

describe("formatting", () => {
	test("signs the change and uses a true minus", () => {
		expect(fmtChange(4.9589)).toBe("+4.96%");
		expect(fmtChange(-11.4856)).toBe("−11.49%");
		expect(fmtChange(0)).toBe("0.00%");
		expect(fmtChange(8931.06)).toBe("+8,931%");
		expect(fmtChange(null)).toBe("—");
	});

	test("flags moves of 50% or more as extreme", () => {
		expect(isExtreme(-73.4)).toBe(true);
		expect(isExtreme(12)).toBe(false);
	});
});

describe("regions", () => {
	test("places currencies and falls back to Other", () => {
		expect(regionOf("NGN")).toBe("africa");
		expect(regionOf("EUR")).toBe("europe");
		expect(regionOf("AED")).toBe("middle-east");
		expect(regionOf("XDR")).toBe("other");
	});
});

describe("ranks", () => {
	test("are renumbered without the comparison currency", () => {
		expect(viewRows(ROWS, { order: "strongest" }).map((r) => r.rank)).toEqual([1, 2, 3, 4]);
	});
});

describe("medianChange", () => {
	test("is not dragged by one huge outlier, and skips the comparison currency", () => {
		const rows = [...ROWS, { rank: 6, code: "SYP", changePct: 8931 }];
		// 4.96, 1.2, -1.24, -11.49, 8931 -> middle is 1.2
		expect(medianChange(rows)).toBe(1.2);
		expect(medianChange(ROWS)).toBeCloseTo((1.2 + -1.24) / 2);
		expect(medianChange([])).toBe(null);
	});
});
