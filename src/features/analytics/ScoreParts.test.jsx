import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import ScoreParts from "./ScoreParts";
import { scoreParts } from "../../services/plainLanguage";

/** The two pairs worked through in the spec, as the API sent them on 24 December 2026. */
const make = (values, over) => ({
	period: 30,
	dayCounts: { recorded: 28, up: 10 },
	scoreDetail: {
		version: "1.1.0",
		components: [
			{ key: "performance", weight: 0.3, value: values[0], points: values[4]?.[0] },
			{ key: "momentum", weight: 0.25, value: values[1], points: values[4]?.[1] },
			{ key: "trend", weight: 0.25, value: values[2], points: values[4]?.[2] },
			{ key: "stability", weight: 0.2, value: values[3], steadiness: 94, points: values[4]?.[3] },
		],
	},
	...over,
});
const eurUsd = make([41, 71, 32, 3, [-2.7, 5.25, -4.5, -9.4377]], {
	changePct: -2.23,
	momentum: "weak",
	volatility: "low",
	score: 39,
});
const usdNgn = make([55, 60, 68, 91], {
	changePct: 1.36,
	momentum: "moderate",
	score: 67,
	dayCounts: { recorded: 28, up: 16 },
});
const statuses = (a, b = "USD", q = "NGN") => Object.fromEntries(scoreParts(a, b, q).parts.map((p) => [p.key, p.status]));

describe("ScoreParts", () => {
	test("a steady fall reads as points taken away, not as a low steadiness", () => {
		const { container } = render(<ScoreParts analytics={eurUsd} base="EUR" quote="USD" />);
		expect(
			screen.getByText("Steadiness, minus 9.4 points. It fell, with calm daily moves.")
		).toBeInTheDocument();
		expect(screen.getByText("Direction, minus 4.5 points. It rose on only 10 of 28 days.")).toBeInTheDocument();
		expect(screen.getByText("50 to start, −11.4 from these four parts = 39")).toBeInTheDocument();
		// The side of the centre line carries the direction without colour.
		const side = (key) => container.querySelector(`[data-factor="${key}"] [data-points-bar]`).dataset.pointsBar;
		expect(side("stability")).toBe("left");
		expect(side("momentum")).toBe("right");
	});

	test("a rise adds points, and a steady pace is not called speeding up", () => {
		render(<ScoreParts analytics={usdNgn} base="USD" quote="NGN" />);
		expect(screen.getByText("Change of pace, plus 2.5 points. The rise has kept up its pace.")).toBeInTheDocument();
		expect(screen.getByText("50 to start, +16.7 from these four parts = 67")).toBeInTheDocument();
	});

	test("uses the API's unrounded points when they are there", () => {
		const exact = make([41, 71, 32, 3, [-2.5731, 5.25, -4.5, -9.4377]], { changePct: -2.23, momentum: "weak", score: 39 });
		expect(scoreParts(exact, "EUR", "USD").total).toBeCloseTo(-11.2608, 4);
	});

	test("words follow the measurement as well as the sign", () => {
		// Fell overall, although it rose on most days.
		expect(statuses({ ...eurUsd, dayCounts: { recorded: 28, up: 16 } }).trend).toBe(
			"It rose on 16 of 28 days, but the falls were bigger than the rises."
		);
		// Too small a move to set a direction, with uneven days.
		const flat = make([51, 51, 50, 51], { changePct: 0.1, momentum: "strong", volatility: "low", score: 50 });
		expect(statuses({ ...flat, dayCounts: { recorded: 28, up: 20 } }).trend).toMatch(/didn’t move far enough/);
		expect(statuses({ ...flat, dayCounts: { recorded: 28, up: 14 } }).trend).toBe("Up days and down days were about even.");
		// Nothing happened to a pegged pair, which is steady rather than mixed.
		expect(statuses(flat).stability).toBe("It had calm daily moves, but didn’t go far enough either way to count.");
		// The same word as the "Daily movement" tile, whatever the pair's steadiness figure.
		expect(statuses({ ...eurUsd, volatility: "moderate" }).stability).toBe("It fell, with moderate daily moves.");
		expect(statuses({ ...eurUsd, volatility: "high" }).stability).toBe("It fell, but with large daily moves.");
		expect(statuses(flat).performance).toBe("The rate ended close to where it started.");
	});

	test("shows nothing without parts", () => {
		const { container } = render(<ScoreParts analytics={{ scoreDetail: null }} base="A" quote="B" />);
		expect(container).toBeEmptyDOMElement();
	});
});
