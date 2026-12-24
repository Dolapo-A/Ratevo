import { afterEach, describe, expect, test } from "vitest";
import { parseHash, replacePairInUrl } from "./useHashRoute";

afterEach(() => window.history.replaceState(null, "", "/"));

describe("pair links", () => {
	test("accepts lowercase codes, and the address is corrected", () => {
		expect(parseHash("#/pair/usd-ngn")).toMatchObject({ pair: { base: "USD", quote: "NGN" } });
		window.history.replaceState(null, "", "#/pair/usd-ngn");
		replacePairInUrl("USD", "NGN");
		expect(window.location.hash).toBe("#/pair/USD-NGN");
	});

	test("names only the codes it doesn't recognise", () => {
		expect(parseHash("#/pair/XXX-YYY")).toMatchObject({ pair: null, unknown: { codes: ["XXX", "YYY"] } });
		expect(parseHash("#/pair/USD-YYY").unknown).toEqual({ base: "USD", quote: "YYY", codes: ["YYY"] });
		expect(parseHash("#/pair/dollars-NGN").unknown.codes).toEqual(["DOLLARS"]);
		expect(parseHash("#/pair/%E0%A4%A-NGN").unknown.codes).toHaveLength(1);
	});

	test("leaves an address with an unknown code as it was typed", () => {
		window.history.replaceState(null, "", "#/pair/USD-YYY");
		replacePairInUrl("USD", "NGN");
		expect(window.location.hash).toBe("#/pair/USD-YYY");
	});

	test("drops unknown codes from a compare link", () => {
		expect(parseHash("#/compare/USD-NGN,USD-YYY").pairs).toEqual([{ base: "USD", quote: "NGN" }]);
	});
});
