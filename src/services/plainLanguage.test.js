import { describe, test, expect } from "vitest";
import {
	anomaliesInView,
	chipLabel,
	moveDirection,
	moveSentence,
	pctMagnitude,
	otherDaysSentence,
	risingDaysSentence,
	risingDaysShort,
	paceVerdict,
	rangePositionPhrase,
	scoreBandName,
	summarySentence,
	typicalDayMove,
	unusualDaySentence,
	volatilityName,
	windowPhrase,
} from "./plainLanguage";

describe("plain-language wording", () => {
	test("direction is a count of days, not a second verdict", () => {
		const days = { recorded: 28, up: 11, down: 16, flat: 1 };
		expect(risingDaysShort(days)).toBe("Rose on 11 of 28 days");
		expect(otherDaysSentence(days)).toBe("It fell on 16 and stayed level on 1.");
		expect(otherDaysSentence({ recorded: 2, up: 2, down: 0, flat: 0 })).toBeNull();
		expect(risingDaysShort(null)).toBeNull();
	});

	test("range position uses the engine's cut points, in words", () => {
		expect(rangePositionPhrase(0.9, 30)).toBe("Near its 30-day high");
		expect(rangePositionPhrase(0.7, 30)).toBe("Higher than most of the last 30 days");
		expect(rangePositionPhrase(0.5, 365)).toBe("About in the middle of its 1-year range");
		expect(rangePositionPhrase(0.2, 7)).toBe("Lower than most of the last 7 days");
		expect(rangePositionPhrase(0.05, 180)).toBe("Near its 6-month low");
		expect(rangePositionPhrase(null, 30)).toBeNull();
		// Only a rate that is the high or low is "at" it.
		expect(rangePositionPhrase(1, 30)).toBe("At its 30-day high");
		expect(rangePositionPhrase(0, 30)).toBe("At its 30-day low");
		expect(rangePositionPhrase(0.5, 30, { flat: true })).toBe("The same all through the last 30 days");
	});

	test("volatility becomes a typical day's move in money", () => {
		expect(volatilityName("very_high")).toBe("Very large swings");
		expect(typicalDayMove(0.578, 1363.1, "USD", "NGN")).toBe(
			"On a typical day the rate moves about 0.6%, or roughly 8 NGN per USD."
		);
		// A small rate keeps its decimals instead of rounding to zero.
		expect(typicalDayMove(0.3, 0.92, "USD", "EUR")).toBe(
			"On a typical day the rate moves about 0.3%, or roughly 0.0028 EUR per USD."
		);
		expect(typicalDayMove(null, 1363.1, "USD", "NGN")).toBeNull();
	});

	test("a move is said as how much more or less one unit buys", () => {
		expect(moveSentence({ to: 1363.1, abs: 16.88 }, 1.25, "USD", "NGN", 30)).toBe(
			"+1.3%: 1 USD now buys 16.88 more NGN than 30 days ago."
		);
		expect(moveSentence(null, -0.4, "USD", "EUR", 1)).toBe("−0.4%: 1 USD buys less EUR than yesterday.");
		expect(moveSentence(null, null, "USD", "EUR", 30)).toBeNull();
		// The change carries the decimals of its rate, so it can be seen in the rate.
		expect(moveSentence({ to: 1.0678, abs: -0.0243 }, -2.23, "EUR", "USD", 30)).toBe(
			"−2.2%: 1 EUR now buys 0.0243 fewer USD than 30 days ago."
		);
	});

	test("a change that rounds to nothing is said in words, with no direction", () => {
		const move = { to: 1.1943, abs: -0.00002738 };
		expect(moveSentence(move, -0.002, "GBP", "EUR", 30)).toBe("1 GBP buys about the same EUR as 30 days ago.");
		expect(moveDirection(move, -0.002)).toBe(0);
		expect(moveSentence(null, 0.03, "USD", "EUR", 1)).toBe("1 USD buys about the same EUR as yesterday.");
		expect(moveDirection({ to: 1.0678, abs: -0.0243 }, -2.23)).toBe(-1);
	});

	test("the summary combines position, rising days and daily movement, with no verdict of its own", () => {
		expect(
			summarySentence(
				{ range: { days: 7, position: 0.9 }, dayCounts: { up: 2, recorded: 7 }, volatility: "high" }
			)
		).toBe(
			"Today's rate is close to the highest it's been in the last 7 days. It rose on 2 of the 7 days we could compare, with large daily moves."
		);
		expect(summarySentence({ range: null, trend: null, volatility: null })).toBeNull();
	});

	test("a tiny difference between windows is not announced as a change of pace", () => {
		expect(paceVerdict({ changePct: 1.25, priorPeriod: 1.43, dailyVolPct: 0.578, days: 30 }).key).toBe("same");
		expect(paceVerdict({ changePct: 4, priorPeriod: 1, dailyVolPct: 0.2, days: 30 }).key).toBe("faster");
		expect(paceVerdict({ changePct: 0.5, priorPeriod: 3, dailyVolPct: 0.2, days: 30 }).key).toBe("slower");
		expect(paceVerdict({ changePct: -1, priorPeriod: 2, dailyVolPct: 0.2, days: 30 }).key).toBe("turned_down");
		expect(paceVerdict({ changePct: null, priorPeriod: 2 })).toBeNull();
	});

	test("unusual days are scaled against a normal day and limited to the period on screen", () => {
		expect(unusualDaySentence({ date: "2026-11-20", pct: 1.76, z: 5.31 }, "USD", "NGN")).toMatch(
			/^20 Nov.*: USD rose 1\.76% against NGN in a single day, about 5 times a normal day's move\.$/
		);
		expect(unusualDaySentence({ date: "2026-11-20", pct: -2.1, z: -3.2 }, "USD", "NGN")).toMatch(/USD fell 2\.10%/);
		expect(unusualDaySentence({ date: "2026-11-22", pct: 1.76, z: 3.7, spanDays: 2 }, "USD", "NGN")).toMatch(
			/USD rose 1\.76% against NGN over 2 days \(no rate was recorded in between\), about 4 times a normal 2-day move\.$/
		);

		const analytics = {
			measured: { fromDate: "2026-10-30" },
			anomalies: [
				{ date: "2026-10-26", pct: 1.92 },
				{ date: "2026-11-20", pct: 1.76 },
			],
		};
		expect(anomaliesInView(analytics).map((a) => a.date)).toEqual(["2026-11-20"]);
	});

	test("labels for windows, chips and score bands", () => {
		expect(windowPhrase(30)).toBe("last 30 days");
		expect(windowPhrase(1)).toBe("since yesterday");
		expect(chipLabel("24H")).toBe("1D");
		expect(chipLabel("30D")).toBe("30D");
		expect(scoreBandName("balanced")).toBe("Flat");
		expect(scoreBandName("weak")).toBe("Falling");
	});
});

describe("derived figures read off the engine (backlog item 2)", () => {
	test("rising days are counted, not estimated from a share", () => {
		expect(risingDaysSentence({ recorded: 25, up: 14, down: 11, flat: 0 })).toBe(
			"It rose on 14 of the 25 days we could compare."
		);
		expect(risingDaysSentence(null)).toBeNull();
	});

	test("a non-zero move never prints as 0.0%", () => {
		expect(pctMagnitude(0.04)).toBe("less than 0.1%");
		expect(pctMagnitude(0)).toBe("0.0%");
		expect(pctMagnitude(-1.26)).toBe("1.3%");
		expect(moveSentence({ to: 1398.92, abs: 0.5 }, 0.04, "USD", "NGN", 7)).toBe(
			"Up less than 0.1%: 1 USD now buys 0.50 more NGN than 7 days ago."
		);
	});
});
