import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { buildChartSeries } from "./chartSeries";
import { ChartTooltip } from "./ConversionChart";

// The loading animation draws on canvas, which jsdom lacks; it isn't under test.
vi.mock("./LoadingComponent", () => ({ default: () => null }));

describe("the chart series", () => {
	test("fills every calendar date, with null where no rate was recorded", () => {
		const { points, gaps, missingCount } = buildChartSeries([
			{ date: "2026-11-01", value: 100 },
			{ date: "2026-11-04T00:00:00Z", value: 103 },
			{ date: "2026-11-05", value: 102 },
		]);
		expect(points.map((p) => p.day)).toEqual([
			"2026-11-01",
			"2026-11-02",
			"2026-11-03",
			"2026-11-04",
			"2026-11-05",
		]);
		expect(points.filter((p) => p.missing).map((p) => p.value)).toEqual([null, null]);
		expect(gaps).toEqual([{ from: "2026-11-01", to: "2026-11-04", days: 2 }]);
		expect(missingCount).toBe(2);
	});

	test("measures each day's change from the previous recorded rate, and says when that spans a gap", () => {
		const { points } = buildChartSeries([
			{ date: "2026-11-01", value: 100 },
			{ date: "2026-11-04", value: 103 },
			{ date: "2026-11-05", value: 102.97 },
		]);
		const nov4 = points.find((p) => p.day === "2026-11-04");
		expect(nov4.dayChangePct).toBeCloseTo(3);
		expect(nov4.afterGap).toBe(true);
		expect(points.find((p) => p.day === "2026-11-05").afterGap).toBe(false);
		expect(points[0].dayChangePct).toBeNull();
	});

	test("crosses a month boundary in UTC without inventing or losing a day", () => {
		const { points, missingCount } = buildChartSeries([
			{ date: "2026-10-30", value: 1 },
			{ date: "2026-11-02", value: 1 },
		]);
		expect(points.map((p) => p.day)).toEqual(["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"]);
		expect(missingCount).toBe(2);
	});

	test("attaches the engine's unusual-day record to its date", () => {
		const anomaly = { date: "2026-11-02", pct: 2.4, z: 4.1, severity: "high" };
		const { points } = buildChartSeries(
			[
				{ date: "2026-11-01", value: 1 },
				{ date: "2026-11-02", value: 1.024 },
			],
			[anomaly]
		);
		expect(points[1].anomaly).toBe(anomaly);
		expect(points[0].anomaly).toBeNull();
	});

	test("returns nothing for no data", () => {
		expect(buildChartSeries(undefined).points).toEqual([]);
		expect(buildChartSeries([]).gaps).toEqual([]);
	});
});

describe("the chart tooltip", () => {
	const show = (point) =>
		render(<ChartTooltip active payload={[{ payload: point }]} base="USD" quote="NGN" />);

	test("gives the exact date, the rate and the change since the day before", () => {
		show({ day: "2026-11-05", value: 1365.57, dayChangePct: -0.42, afterGap: false, anomaly: null });
		const tip = document.querySelector("[data-chart-tooltip]");
		expect(tip).toHaveTextContent("5 Nov 2026");
		expect(tip).toHaveTextContent("1 USD = 1,365.57 NGN");
		expect(tip).toHaveTextContent("Down 0.42% since the day before");
	});

	test("explains an unusual day", () => {
		show({ day: "2026-11-05", value: 1, dayChangePct: 3, afterGap: false, anomaly: { severity: "high" } });
		expect(screen.getByText(/Very unusual day/)).toBeInTheDocument();
	});

	test("does not call a move across a missing day a one-day move", () => {
		show({ day: "2026-11-22", value: 1, dayChangePct: 1.76, afterGap: true, anomaly: { severity: "high", spanDays: 2 } });
		const tip = document.querySelector("[data-chart-tooltip]");
		expect(tip).toHaveTextContent("Very unusual move. It covers 2 days");
		expect(tip).not.toHaveTextContent("one-day");
	});

	test("says a missing day has no rate instead of showing one", () => {
		show({ day: "2026-11-03", value: null, missing: true });
		expect(document.querySelector("[data-chart-tooltip]")).toHaveTextContent("We have no rate for this day");
		expect(screen.queryByText(/1 USD =/)).not.toBeInTheDocument();
	});

	test("compares with the last recorded day after a gap", () => {
		show({ day: "2026-11-04", value: 103, dayChangePct: 3, afterGap: true, anomaly: null });
		expect(screen.getByText(/since the last recorded day/)).toBeInTheDocument();
	});
});
