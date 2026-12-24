import { describe, expect, test } from "vitest";
import { missingDaysSentence, pairLabels } from "./pairLabels";

/** The API's test/pairLabels.test.js checks the same words: the two files are one vocabulary. */
describe("pairLabels", () => {
	test("each key has one label", () => {
		expect(
			pairLabels({
				scoreDetail: { band: "soft" },
				volatility: "moderate",
				momentum: "moderate",
				dayCounts: { up: 11, recorded: 28 },
				coverage: { window: { recordedDays: 29, expectedDays: 31 } },
			})
		).toEqual({
			verdict: "Slipping",
			dailyMovement: "Moderate swings",
			changeOfPace: "Same pace",
			direction: "It rose on 11 of the 28 days we could compare.",
			daysRecorded: "29 of 31 days recorded",
		});
	});

	test("missing days are one fixed sentence", () => {
		expect(missingDaysSentence(29, 31)).toBe("2 of 31 days have no recorded rate.");
		expect(missingDaysSentence(30, 31)).toBe("1 of 31 days has no recorded rate.");
		expect(missingDaysSentence(31, 31)).toBeNull();
	});
});
