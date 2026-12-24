import { describe, test, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ConversionChart from "./ConversionChart";

/**
 * The header states "1 USD = 1,330.64 NGN". Both halves come from different
 * places — the rate from the quote query, the currencies from the selected pair —
 * and this file exists because those two can disagree.
 *
 * Changing the window changes the history query key, which drops its data to
 * undefined for a frame. The quote is keyed separately and survives that frame, so
 * the header had a rate to print and no currencies to print it between. It
 * rendered "1 undefined = 1330.64 undefined" — a figure that looks like a
 * measurement and belongs to no pair at all.
 */

// Recharts measures its container, which jsdom reports as zero. Stubbing the
// chart leaves the header, which is what is under test here.
vi.mock("recharts", () => ({
	ResponsiveContainer: ({ children }) => <div>{children}</div>,
	AreaChart: ({ children }) => <div>{children}</div>,
	Area: () => null,
	XAxis: () => null,
	YAxis: () => null,
	Tooltip: () => null,
	CartesianGrid: () => null,
	ReferenceLine: () => null,
	ReferenceArea: () => null,
	ReferenceDot: () => null,
}));

const data = [
	{ date: "2026-09-20", value: 1320.1 },
	{ date: "2026-09-25", value: 1325.4 },
	{ date: "2026-10-03", value: 1330.6356 },
];

function renderChart(overrides = {}) {
	return render(
		<ConversionChart
			data={data}
			base="USD"
			quote="NGN"
			conversionRate={1330.6356}
			isLoading={false}
			error={null}
			period={30}
			setPeriod={() => {}}
			change={{}}
			changeLabel={{}}
			{...overrides}
		/>
	);
}

describe("the chart header", () => {
	// The rate is the rate card's headline. The chart's header states the
	// selected window's change instead, next to the window it belongs to.
	test("states the selected window's change, naming the pair", () => {
		renderChart({ change: { 30: 0.92 } });
		expect(document.querySelector("[data-period-change]")).toHaveTextContent(
			"USD up 0.92% against NGN over the last 30 days"
		);
	});

	test("follows the selected window", () => {
		renderChart({ period: 7, change: { 7: -1.25, 30: 0.92 } });
		expect(document.querySelector("[data-period-change]")).toHaveTextContent(
			"USD down 1.25% against NGN over the last 7 days"
		);
	});

	test("says so when the window can't be measured yet, rather than showing 0%", () => {
		renderChart({ change: { 30: null }, available: 12 });
		expect(document.querySelector("[data-short-history]")).toHaveTextContent(
			"We have 12 days of rates for this pair. The 30-day view needs more."
		);
		expect(screen.queryByText(/0\.00%/)).not.toBeInTheDocument();
	});

	test("never mentions history while loading or after a failure", () => {
		const { container, rerender } = renderChart({ data: [], isLoading: true, status: "loading", change: undefined });
		const silent = () => {
			expect(container.textContent).not.toMatch(/history|past rates for|needs more|days of rates/i);
			container.querySelectorAll("[title]").forEach((el) => expect(el.title).not.toMatch(/days of rates|needs/));
		};
		silent();
		const onRetry = vi.fn();
		rerender(<ConversionChart data={[]} base="USD" quote="NGN" error period={30} setPeriod={() => {}} status="failed" onRetry={onRetry} />);
		silent();
		screen.getByRole("button", { name: "Try again" }).click();
		expect(onRetry).toHaveBeenCalled();
	});

	test("never prints undefined when the pair isn't known yet", () => {
		// A window change drops the history for a frame; the pair can be blank on
		// a first visit while the geo lookup runs.
		renderChart({ base: undefined, quote: undefined, change: { 30: 0.92 } });
		expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
		expect(document.querySelector("[data-period-change]")).toBeNull();
		expect(screen.getByText("Past rates")).toBeInTheDocument();
	});

	test("withholds the change for an empty-string currency too", () => {
		renderChart({ quote: "", change: { 30: 0.92 } });
		expect(document.querySelector("[data-period-change]")).toBeNull();
	});

	test("prints nothing undefined anywhere in the header", () => {
		const { container } = renderChart({ data: [], base: undefined, quote: undefined });
		expect(container.textContent).not.toContain("undefined");
		expect(container.textContent).not.toContain("NaN");
	});
});

describe("the chart key", () => {
	const change = { 30: 0.8 };
	test("explains missing days when the data has gaps", () => {
		// 20 Sep → 25 Sep → 3 Oct: 4 + 7 = 11 days without a rate.
		renderChart({ change });
		expect(document.querySelector("[data-chart-key]")).toHaveTextContent("No rate recorded on 11 days");
	});

	test("explains the unusual-day marker when one is drawn", () => {
		renderChart({ change, anomalies: [{ date: "2026-09-25", pct: 0.4, z: 4.2, severity: "high" }] });
		expect(document.querySelector("[data-chart-key]")).toHaveTextContent(/Unusual day/);
	});

	test("isn't drawn when there's nothing to explain", () => {
		renderChart({ change, data: [{ date: "2026-10-02", value: 1 }, { date: "2026-10-03", value: 1.1 }] });
		expect(document.querySelector("[data-chart-key]")).toBeNull();
	});
});
