import { describe, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { FullPicture, PairHero } from "./PairView";

const analytics = {
	period: 30,
	currentRate: 1365.57,
	changePct: 1.3,
	change: { 30: 1.3 },
	trend: "upward",
	persistence: 0.567,
	momentum: "moderate",
	volatility: "moderate",
	dayCounts: { recorded: 28, up: 16, down: 11, flat: 1 },
	dailyVolPct: 0.46,
	annualisedVolPct: 8.8,
	move: { from: 1348.03, to: 1365.57, abs: 17.54, pct: 1.3 },
	range: { days: 30, low: 1345.87, high: 1380.14, lowDate: "2026-11-03", highDate: "2026-11-24", position: 0.57, positionPct: 57, fromHighPct: 1.06, fromLowPct: 1.46 },
	coverage: { last: "2026-12-06", available: 353, measurableDays: 30 },
	score: 64,
	scoreBand: "Positive",
	scoreDetail: {
		band: "positive",
		version: "1.0.0",
		components: [
			{ key: "performance", value: 55, weight: 0.3 },
			{ key: "momentum", value: 60, weight: 0.25 },
			{ key: "trend", value: 68, weight: 0.25 },
			{ key: "stability", value: 78, weight: 0.2 },
		],
	},
};

describe("the pair hero", () => {
	test("labels the date the rate belongs to, and flags it when it is old", () => {
		const stale = { ...analytics, provenance: { freshness: { latestObservation: "2026-12-04", ageDays: 3, stale: true } } };
		const { rerender } = render(<PairHero analytics={analytics} base="USD" quote="NGN" />);
		expect(document.querySelector("[data-rate-date]")).toHaveTextContent(/^rate for 6 Dec/);
		expect(document.querySelector("[data-stale]")).toBeNull();

		rerender(<PairHero analytics={stale} base="USD" quote="NGN" />);
		expect(document.querySelector("[data-stale]")).toHaveTextContent("No newer rate yet");
	});


	test("leads with the rate, says what it means, and links the score to the full picture", () => {
		render(
			<PairHero analytics={analytics} base="USD" quote="NGN">
				<p>converter here</p>
			</PairHero>
		);
		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("1 USD = 1,365.57 NGN");
		expect(screen.getByRole("link", { name: /Ratevo Trend Score\s*64\s*\/100/ })).toHaveAttribute("href", "#full-picture");
		expect(screen.getByText(/Where today sits/)).toBeInTheDocument();
		expect(screen.getByText("converter here")).toBeInTheDocument();
	});

	test("is an executive summary: the move, one line of interpretation, and range position said once", () => {
		render(<PairHero analytics={analytics} base="USD" quote="NGN" />);
		expect(document.querySelector("[data-move-line]")).toHaveTextContent(
			"+1.3%: 1 USD now buys 17.54 more NGN than 30 days ago."
		);
		// The interpretation leaves range position to the track beside it.
		const interpretation = document.querySelector("[data-interpretation]");
		expect(interpretation).toHaveTextContent(/^It rose on \d+ of the \d+ days we could compare, with moderate daily moves\.$/);
		expect(interpretation).not.toHaveTextContent(/Today's rate is/);
		// Every window's change is detail, and lives in the full picture.
		expect(screen.queryByText(/How 1 USD has moved against NGN/)).not.toBeInTheDocument();
	});

	test("lets the page open the full picture itself when it needs to switch section first", () => {
		const calls = [];
		render(<PairHero analytics={analytics} base="USD" quote="NGN" onOpenDetail={(id) => calls.push(id)} />);
		fireEvent.click(screen.getByRole("link", { name: /Ratevo Trend Score/ }));
		expect(calls).toEqual(["full-picture"]);
	});
});

describe("a pair with a high-inflation currency", () => {
	const long = { ...analytics, period: 90, range: { ...analytics.range, days: 90 }, change: { 90: 5, 365: 25 } };
	const line = () => document.querySelector("[data-past-year]");

	test("states its measured past year on long windows, from the high-inflation side", () => {
		render(<PairHero analytics={long} base="USD" quote="NGN" />);
		expect(line()).toHaveTextContent("NGN has lost 20.0% against USD over the past year.");
	});

	test("leaves it out on short windows, ordinary pairs, and without a year of rates", () => {
		const { rerender } = render(<PairHero analytics={analytics} base="USD" quote="NGN" />);
		expect(line()).toBeNull();
		rerender(<PairHero analytics={long} base="USD" quote="EUR" />);
		expect(line()).toBeNull();
		rerender(<PairHero analytics={{ ...long, change: { 90: 5, 365: null } }} base="USD" quote="NGN" />);
		expect(line()).toBeNull();
	});

	test("can be turned round when the page allows it", () => {
		const turned = [];
		render(<PairHero analytics={analytics} base="USD" quote="NGN" onTurn={() => turned.push(1)} />);
		fireEvent.click(screen.getByRole("button", { name: "Show 1 NGN in USD" }));
		expect(turned).toHaveLength(1);
	});
});

describe("the full picture", () => {
	test("shows direction, pace and daily movement, without repeating the rate card", () => {
		render(
			<FullPicture
				analytics={{ ...analytics, dayCounts: { recorded: 28, up: 16, down: 11, flat: 1 } }}
				base="USD"
				quote="NGN"
			/>
		);
		const section = screen.getByRole("region", { name: "The full picture" });
		expect(within(section).getByText("Rose on 16 of 28 days")).toBeInTheDocument();
		expect(within(section).getByText("It fell on 11 and stayed level on 1.")).toBeInTheDocument();
		expect(within(section).getByText("Same pace")).toBeInTheDocument();
		expect(within(section).getByText(/Over a year that adds up to about 9%/)).toBeInTheDocument();
		// The move and range position are the rate card's; not said again here.
		expect(within(section).queryByText(/now buys/)).not.toBeInTheDocument();
		expect(within(section).queryByText(/below the 30-day high/)).not.toBeInTheDocument();
	});

	test("shows the score with its four weighted parts, and the method on request", () => {
		render(<FullPicture analytics={analytics} base="USD" quote="NGN" />);
		expect(screen.getByRole("img", { name: /Ratevo Trend Score 64 out of 100/ })).toBeInTheDocument();
		const parts = document.querySelectorAll("[data-factor]");
		expect(parts).toHaveLength(4);
		expect(screen.getByText("30%")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "How we calculate the score" }));
		expect(screen.getByText(/the same rates always give the same score/)).toBeInTheDocument();
	});

	test("says the score isn't ready when there isn't enough history", () => {
		render(<FullPicture analytics={{ ...analytics, score: null, scoreDetail: null }} base="USD" quote="NGN" />);
		expect(screen.getByText("Not ready yet")).toBeInTheDocument();
	});
});

import { compactPct } from "../../services/compactPct";

describe("period changes", () => {
	test("use fewer decimals as they grow, so huge moves still fit", () => {
		expect(compactPct(0.254)).toBe("0.25%");
		expect(compactPct(-12.44)).toBe("12.4%");
		expect(compactPct(1232.3)).toBe("1,232%");
	});

	test("flag extreme moves in plain words", () => {
		render(
			<FullPicture analytics={{ ...analytics, change: { 1: 0.01, 7: 1232.3, 365: 1243.26 } }} base="ZWL" quote="GBP" />
		);
		expect(screen.getByLabelText("7 days: up 1,232%")).toBeInTheDocument();
		expect(screen.getByText(/redenominated/)).toBeInTheDocument();
	});
});
