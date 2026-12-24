import { describe, expect, test } from "vitest";
import { pctSign, signedPct } from "./percentFormat";

describe("signedPct", () => {
	test("two decimals by default, with a sign", () => {
		expect(signedPct(1.362)).toBe("+1.36%");
		expect(signedPct(-2.2347)).toBe("−2.23%");
		expect(signedPct(1234.5)).toBe("+1,234.50%");
	});

	test("a change that rounds to zero has no sign", () => {
		expect(signedPct(-0.004)).toBe("0.00%");
		expect(signedPct(0.04, 1)).toBe("0.0%");
		expect(signedPct(-0)).toBe("0.00%");
		expect(pctSign(-0.004)).toBe(0);
		expect(pctSign(-0.006)).toBe(-1);
	});

	test("a dash when it isn't measured", () => {
		expect(signedPct(null)).toBe("—");
		expect(pctSign(undefined)).toBe(0);
	});
});
