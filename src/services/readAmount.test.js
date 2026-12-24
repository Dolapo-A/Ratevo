import { describe, expect, test } from "vitest";
import { readAmount } from "./readAmount";

describe("reading a typed amount", () => {
	test.each([
		["1,50", 1.5, "1.50"],
		["1,5", 1.5, "1.5"],
		["1234,56", 1234.56, "1234.56"],
		["1.234,56", 1234.56, "1234.56"],
		["1.234.567", 1234567, "1234567"],
		["1,234.56", 1234.56, "1234.56"],
		["1 500", 1500, "1500"],
		["1.500", 1.5, "1.500"],
		// Rule 3, repeated commas, other spaces, India's grouping, half-typed decimals.
		["1,500", 1500, "1500"],
		["1,234,567.89", 1234567.89, "1234567.89"],
		["1\u202f234\u00a0567,8", 1234567.8, "1234567.8"],
		["12,34,567.50", 1234567.5, "1234567.50"],
		["12.", 12, "12"],
		["12,", 12, "12"],
		[".5", 0.5, "0.5"],
		[",5", 0.5, "0.5"],
		["007", 7, "7"],
		["0", 0, "0"],
		// A zero can't start a thousands group, and four digits can't come before one.
		["0,500", 0.5, "0.500"],
		["1234,567", 1234.567, "1234.567"],
	])("%s", (typed, value, text) => {
		expect(readAmount(typed)).toEqual({ value, text, problem: null });
	});

	test.each([
		["2k", "symbols"],
		["$100", "symbols"],
		["1e5", "symbols"],
		["−50", "negative"],
		["-50", "negative"],
		["1,23,45", "unreadable"],
		["1.2.3", "unreadable"],
		["1,234.5.6", "unreadable"],
		["1,23.45", "unreadable"],
		[".", "unreadable"],
		["9999999999999999", "tooLarge"],
	])("%s gives no figure", (typed, problem) => {
		expect(readAmount(typed)).toEqual({ value: null, text: "", problem });
	});

	test("an empty field is not a mistake", () => {
		for (const empty of ["", "  ", null, undefined]) expect(readAmount(empty)).toEqual({ value: null, text: "", problem: null });
	});

	test("what it prints reads back as the same amount", () => {
		for (const typed of ["1,50", "1.234,56", "1.234.567", "1.500", "0,500"]) {
			const once = readAmount(typed);
			expect(readAmount(once.text)).toEqual(once);
		}
	});
});
