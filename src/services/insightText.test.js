import { describe, expect, test } from "vitest";
import { confidenceLabel, groupFigure, insightState, insightTokens } from "./insightText";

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

describe("confidenceLabel", () => {
	test("counts the window's calendar dates when the engine sends them (N + 1)", () => {
		expect(confidenceLabel("medium", 30, 5, 31).reason).toBe("26 of 31 days recorded");
		expect(confidenceLabel("high", 30, 0, 31).reason).toBe("all 31 days recorded");
	});


	test("never says the period is full when days are missing", () => {
		expect(confidenceLabel("medium", 30, 5)).toMatchObject({
			title: "Medium confidence",
			reason: "25 of 30 days recorded",
		});
		expect(confidenceLabel("high", 30, 1).reason).toBe("29 of 30 days recorded");
	});

	test("says all days are recorded only when none are missing", () => {
		expect(confidenceLabel("high", 30, 0).reason).toBe("all 30 days recorded");
	});

	test("makes no claim about gaps when the API does not send a count", () => {
		expect(confidenceLabel("high", 30).reason).toBe("covers the last 30 days");
	});

	test("explains medium and low without a gap count", () => {
		expect(confidenceLabel("medium", 30, 0).reason).toMatch(/more history/);
		expect(confidenceLabel("low", 30)).toMatchObject({ title: "Early read" });
	});

	test("returns null for a level it does not know", () => {
		expect(confidenceLabel(undefined, 30)).toBeNull();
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
