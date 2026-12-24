import { describe, expect, test } from "vitest";
import { groupFigure, insightState, insightTokens, recordedDaysLabel } from "./insightText";

/**
 * The AI text's numbers are checked on the server. These tests pin that the
 * client only changes how they look, never what they are.
 */

describe("groupFigure", () => {
	test("groups the thousands of a rate", () => {
		expect(groupFigure("1369.03")).toBe("1,369.03");
	});

	test("leaves a bare four-digit number alone, since it may be a year", () => {
		expect(groupFigure("2025")).toBe("2025");
		expect(groupFigure("353")).toBe("353");
	});

	test("groups large whole numbers and keeps the percent sign", () => {
		expect(groupFigure("12500")).toBe("12,500");
		expect(groupFigure("8931.5%")).toBe("8,931.5%");
	});
});

describe("insightTokens", () => {
	test("marks figures, percentages and dates and keeps punctuation as words", () => {
		const tokens = insightTokens("rose 1.67% to 1369.03, set on 2026-11-24.");
		const figures = tokens.filter((t) => t.kind !== "word" && t.kind !== "space");
		expect(figures.map((t) => t.kind)).toEqual(["percent", "number", "date"]);
		expect(figures[0].text).toBe("1.67%");
		expect(figures[1].text).toBe("1,369.03");
		expect(figures[2].text).not.toContain("2026-11-24");
		expect(tokens.at(-1)).toEqual({ text: ".", kind: "word" });
	});

	test("treats window lengths as words, not measurements", () => {
		const tokens = insightTokens("Over the last 30 days, a 30-day range, 6 months and 0.63% over 1 year.");
		const figures = tokens.filter((t) => t.kind !== "word" && t.kind !== "space");
		expect(figures.map((t) => t.text)).toEqual(["0.63%"]);
	});

	test("keeps every word of the text in order", () => {
		const text = "The US dollar strengthened against the Nigerian naira.";
		const joined = insightTokens(text)
			.map((t) => t.text)
			.join("");
		expect(joined).toBe(text);
	});

	test("returns nothing for missing text", () => {
		expect(insightTokens(null)).toEqual([]);
		expect(insightTokens("")).toEqual([]);
	});
});

describe("recordedDaysLabel", () => {
	const coverage = (recorded, expected = 31) => ({
		selectedPeriodRecordedDays: recorded,
		selectedPeriodExpectedDays: expected,
		selectedPeriodMissingDays: expected - recorded,
	});

	test("is the count, never the name of a confidence level", () => {
		expect(recordedDaysLabel("high", coverage(29))).toEqual({ level: "high", text: "29 of 31 days recorded" });
		expect(recordedDaysLabel("medium", coverage(26)).text).toBe("26 of 31 days recorded");
		expect(recordedDaysLabel("low", coverage(12)).text).toBe("12 of 31 days recorded");
	});

	test("says nothing when the API sends no count", () => {
		expect(recordedDaysLabel("high", { selectedPeriodMissingDays: 0 })).toBeNull();
		expect(recordedDaysLabel("high", undefined)).toBeNull();
	});
});

describe("a summary in the older words", () => {
	const written = (promptVersion) => ({ insight: { summary: "x" }, provenance: { promptVersion } });

	test("is not shown beside the new ones", () => {
		expect(insightState({ response: written("7") })).toBe("hidden");
		expect(insightState({ response: written("8") })).toBe("ready");
		expect(insightState({ response: written("10") })).toBe("ready");
	});
});

describe("insightState", () => {
	test("loading, then ready when there is text", () => {
		expect(insightState({ isLoading: true })).toBe("loading");
		expect(insightState({ response: { insight: { summary: "x" } } })).toBe("ready");
	});

	test("hides the card when nothing could ever appear", () => {
		for (const reason of ["same_currency", "not_configured", "cache_unavailable"]) {
			expect(insightState({ response: { insight: null, insightUnavailable: reason } })).toBe("hidden");
		}
	});

	test("shows the quiet note when the summary may come back later", () => {
		for (const reason of ["daily_limit_reached", "refused", "failed_checks", "model_error_overloaded"]) {
			expect(insightState({ response: { insight: null, insightUnavailable: reason } })).toBe("unavailable");
		}
		expect(insightState({ error: new Error("network") })).toBe("unavailable");
	});
});
