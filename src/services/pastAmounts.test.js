import { describe, expect, test } from "vitest";
import { pastAmounts } from "./pastAmounts";

const moves = {
	30: { from: 1000, fromDate: "2026-11-21", toDate: "2026-12-21" },
	90: { from: 800, fromDate: "2026-09-22", toDate: "2026-12-21" },
	365: { from: 1600, fromDate: "2025-12-21", toDate: "2026-12-20" },
};

describe("what the same amount got before", () => {
	test("uses each window's recorded rate, and leaves out windows that end on another day", () => {
		const { rows: out } = pastAmounts({ amount: 100, rate: 1250, rateDate: "2026-12-21", moves });
		expect(out).toEqual([
			{ days: 30, date: "2026-11-21", then: 100000, diff: 25000 },
			{ days: 90, date: "2026-09-22", then: 80000, diff: 45000 },
		]);
	});

	test("scales up an amount worth less than 1, and says which amount it used", () => {
		const small = { 30: { ...moves[30], from: 1 / 1000 } };
		const out = pastAmounts({ amount: 100, rate: 1 / 1250, rateDate: "2026-12-21", moves: small });
		expect(out.amount).toBe(100000);
		expect(out.rows[0].then).toBeCloseTo(100);
		expect(out.rows[0].diff).toBeCloseTo(-20);
	});

	test("shows nothing without an amount, a rate or its date", () => {
		const ok = { amount: 100, rate: 1250, rateDate: "2026-12-21", moves };
		expect(pastAmounts({ ...ok, amount: 0 }).rows).toEqual([]);
		expect(pastAmounts({ ...ok, rate: null }).rows).toEqual([]);
		expect(pastAmounts({ ...ok, rateDate: null }).rows).toEqual([]);
	});
});
