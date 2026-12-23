import { describe, test, expect } from "vitest";
import { paginate, pageList, barScale, barWidth, fmtChange, isExtreme, medianChange, viewRows, categoryRows, nextSort, rankingEnds, rowHref, fmtVol } from "./rankingView";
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

describe("categories, sorting and links (Phase 4)", () => {
	const rows = [
		{ rank: 1, code: "UGX", name: "Ugandan Shilling", changePct: 4.96, volatilityPct: 8.2 },
		{ rank: 2, code: "USD", isBase: true, changePct: null, volatilityPct: null },
		{ rank: 3, code: "AED", name: "UAE Dirham", changePct: 0, volatilityPct: 0 },
		{ rank: 4, code: "NGN", name: "Nigerian Naira", changePct: -1.24, volatilityPct: null },
		{ rank: 5, code: "COP", name: "Colombian Peso", changePct: -11.49, volatilityPct: 14.7 },
	];
	const codes = (list) => list.map((r) => r.code);

	test("gainers and losers only hold rises and falls, largest first", () => {
		expect(codes(categoryRows(rows, { category: "gainers" }))).toEqual(["UGX"]);
		expect(codes(categoryRows(rows, { category: "losers", includeHigh: true }))).toEqual(["COP", "NGN"]);
	});

	test("high-inflation currencies have their own view and stay out of gainers, losers and the ends", () => {
		expect(codes(categoryRows(rows, { category: "inflation" }))).toEqual(["NGN"]);
		expect(codes(categoryRows(rows, { category: "losers" }))).toEqual(["COP"]);
		expect(codes(rankingEnds(rows).bottom)).toEqual(["COP"]);
		expect(codes(categoryRows(rows, { category: "all" }))).toContain("NGN");
	});

	test("stable / volatile order by volatility and leave out rows without one", () => {
		expect(codes(categoryRows(rows, { category: "stable" }))).toEqual(["AED", "UGX", "COP"]);
		expect(codes(categoryRows(rows, { category: "volatile" }))).toEqual(["COP", "UGX", "AED"]);
	});

	test("sorting by volatility in the full list sinks rows with no figure", () => {
		const out = categoryRows(rows, { category: "all", sort: { key: "volatility", dir: "asc" } });
		expect(codes(out)).toEqual(["AED", "UGX", "COP", "NGN"]);
	});

	test("nextSort starts each column in its natural direction, then flips", () => {
		expect(nextSort({ key: "change", dir: "asc" }, "currency")).toEqual({ key: "currency", dir: "asc" });
		expect(nextSort({ key: "change", dir: "asc" }, "change")).toEqual({ key: "change", dir: "desc" });
		expect(nextSort(null, "volatility")).toEqual({ key: "volatility", dir: "desc" });
	});

	test("ends never list a flat or falling currency as a riser", () => {
		const { top, bottom } = rankingEnds(rows, { includeHigh: true });
		expect(codes(top)).toEqual(["UGX"]);
		expect(codes(bottom)).toEqual(["COP", "NGN"]);
	});

	test("rows link currency-first with the period, except high-inflation currencies", () => {
		expect(rowHref("EUR", "USD", 90)).toBe("#/pair/EUR-USD/90");
		expect(rowHref("NGN", "USD", 90)).toBe("#/pair/USD-NGN/90");
		expect(fmtVol(41.237)).toBe("41.2%");
		expect(fmtVol(null)).toBe("—");
	});
});

describe("pagination", () => {
	const list = Array.from({ length: 60 }, (_, i) => i);
	test("slices a page and reports where it is", () => {
		const p = paginate(list, 2, 25);
		expect(p.rows[0]).toBe(25);
		expect([p.from, p.to, p.pages, p.total]).toEqual([26, 50, 3, 60]);
	});
	test("clamps a page that no longer exists", () => {
		expect(paginate(list.slice(0, 10), 7, 25).page).toBe(1);
		expect(paginate([], 1, 25)).toMatchObject({ from: 0, to: 0, pages: 1 });
	});
	test("pageList keeps the ends and neighbours", () => {
		expect(pageList(1, 3)).toEqual([1, 2, 3]);
		expect(pageList(5, 10)).toEqual([1, "…", 4, 5, 6, "…", 10]);
	});
});
