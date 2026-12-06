import { describe, expect, test } from "vitest";
import {
	MAX_PAIRS,
	STORAGE_KEY,
	addPair,
	hasPair,
	loadPairs,
	normalisePairs,
	removePair,
	savePairs,
} from "./savedPairs";

function memoryStorage(initial = {}) {
	const data = { ...initial };
	return {
		getItem: (k) => (k in data ? data[k] : null),
		setItem: (k, v) => {
			data[k] = String(v);
		},
		data,
	};
}

describe("saved pairs", () => {
	test("a first visit is told apart from an emptied list", () => {
		expect(loadPairs(memoryStorage())).toBeNull();
		expect(loadPairs(memoryStorage({ [STORAGE_KEY]: "[]" }))).toEqual([]);
	});

	test("round-trips through storage", () => {
		const storage = memoryStorage();
		savePairs([{ base: "USD", quote: "NGN" }], storage);
		expect(loadPairs(storage)).toEqual([{ base: "USD", quote: "NGN" }]);
	});

	test("drops invalid, same-currency and duplicate pairs, and upper-cases codes", () => {
		expect(
			normalisePairs([
				{ base: "usd", quote: "ngn" },
				{ base: "USD", quote: "NGN" },
				{ base: "GBP", quote: "GBP" },
				{ base: "EURO", quote: "USD" },
				null,
				"junk",
			])
		).toEqual([{ base: "USD", quote: "NGN" }]);
	});

	test("survives corrupt or unavailable storage", () => {
		expect(loadPairs(memoryStorage({ [STORAGE_KEY]: "{not json" }))).toEqual([]);
		expect(loadPairs(null)).toBeNull();
		const throwing = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); } };
		expect(loadPairs(throwing)).toEqual([]);
		expect(() => savePairs([{ base: "USD", quote: "NGN" }], throwing)).not.toThrow();
	});

	test("adds once, removes, and caps the list", () => {
		let list = addPair([], { base: "USD", quote: "NGN" });
		list = addPair(list, { base: "USD", quote: "NGN" });
		expect(list).toHaveLength(1);
		expect(hasPair(list, { base: "USD", quote: "NGN" })).toBe(true);
		list = removePair(list, { base: "USD", quote: "NGN" });
		expect(list).toEqual([]);

		const codes = ["AAA", "BBB", "CCC", "DDD", "EEE", "FFF", "GGG", "HHH", "III", "JJJ", "KKK", "LLL", "MMM", "NNN"];
		const many = codes.reduce((acc, c) => addPair(acc, { base: "USD", quote: c }), []);
		expect(many).toHaveLength(MAX_PAIRS);
	});
});
