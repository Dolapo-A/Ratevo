import { describe, expect, it } from "vitest";
import { initialSelection, selectionReducer } from "./selection";

const snapshot = { pairs: [{ base: "USD", quote: "NGN" }, { base: "EUR", quote: "USD" }] };
const reduce = selectionReducer(["USD-NGN", "EUR-USD"]);
const start = initialSelection(snapshot);

describe("shared pair selection", () => {
	it("starts on the first stored pair", () => {
		expect(start).toEqual({ base: "USD", quote: "NGN", shown: "USD-NGN", pending: null });
	});

	it("shows a stored pair and keeps the last stored one for any other pair", () => {
		const eur = reduce(start, { type: "select", base: "EUR", quote: "USD" });
		expect(eur.shown).toBe("EUR-USD");
		const chf = reduce(eur, { type: "select", base: "USD", quote: "CHF" });
		expect(chf).toMatchObject({ base: "USD", quote: "CHF", shown: "EUR-USD" });
	});

	it("ignores a pair of one currency, and swaps when a side takes the other's currency", () => {
		expect(reduce(start, { type: "select", base: "USD", quote: "USD" })).toBe(start);
		expect(reduce(start, { type: "setBase", code: "NGN" })).toMatchObject({ base: "NGN", quote: "USD" });
		expect(reduce(start, { type: "setQuote", code: "USD" })).toMatchObject({ base: "NGN", quote: "USD" });
		expect(reduce(start, { type: "swap" })).toMatchObject({ base: "NGN", quote: "USD" });
	});

	it("builds a pair from two globe clicks", () => {
		const one = reduce(start, { type: "pick", code: "EUR" });
		expect(one).toMatchObject({ pending: "EUR", base: "USD", quote: "NGN" });
		const two = reduce(one, { type: "pick", code: "USD" });
		expect(two).toMatchObject({ base: "EUR", quote: "USD", shown: "EUR-USD", pending: null });
		// Clicking the same currency twice cancels.
		expect(reduce(one, { type: "pick", code: "EUR" }).pending).toBe(null);
		expect(reduce(one, { type: "cancelPick" }).pending).toBe(null);
	});
});
