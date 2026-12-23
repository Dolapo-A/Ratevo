import { describe, test, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import IntelligenceCard from "./IntelligenceCard";

/**
 * The rate card has to say what the numbers mean in words a person converting
 * money can repeat back, always naming which currency got stronger, and still
 * refuse to print a figure the engine withheld.
 */

/** A complete USD → NGN response, shaped like the live engine's. */
function fullAnalytics(overrides = {}) {
	return {
		base: "USD",
		quote: "NGN",
		period: 30,
		currentRate: 1363.1,
		changePct: 1.25,
		move: { from: 1346.22, to: 1363.1, abs: 16.88, pct: 1.25 },
		range: {
			requested: 30,
			days: 30,
			partial: false,
			low: 1345.47,
			high: 1380.14,
			lowDate: "2026-10-31",
			highDate: "2026-11-24",
			position: 0.51,
			positionPct: 51,
			label: "Mid-range",
		},
		trend: "upward",
		trendLabel: "Upward",
		persistence: 0.533,
		dayCounts: { recorded: 30, up: 16, down: 14, flat: 0 },
		momentum: "weak",
		volatility: "moderate",
		volatilityLabel: "Moderate",
		dailyVolPct: 0.578,
		typicalDailyMovePct: 0.578,
		annualisedVolPct: 11.03,
		score: 55,
		scoreBand: "Balanced",
		measured: { requested: 30, spanDays: 30, substituted: false },
		coverage: { missingCount: 0, measurableDays: 30, available: 354, last: "2026-11-29" },
		scoreDetail: {
			value: 55,
			band: "balanced",
			version: "1.0.0",
			components: [
				{ key: "performance", label: "Performance", value: 55, weight: 0.3, note: "" },
				{ key: "momentum", label: "Momentum", value: 29, weight: 0.25, note: "" },
				{ key: "trend", label: "Trend", value: 68, weight: 0.25, note: "" },
				{ key: "stability", label: "Stability", value: 70, weight: 0.2, note: "" },
			],
		},
		...overrides,
	};
}

/** A response from a dataset too young for anything. */
function emptyAnalytics() {
	return {
		base: "USD",
		quote: "NGN",
		period: 90,
		currentRate: 1363.1,
		range: null,
		trend: null,
		persistence: null,
		dayCounts: null,
		volatility: null,
		dailyVolPct: null,
		typicalDailyMovePct: null,
		annualisedVolPct: null,
		score: null,
		scoreBand: null,
		coverage: { available: 12 },
		scoreDetail: { value: null, reason: "Insufficient history to measure: momentum", components: [] },
	};
}

const measure = (label) => document.querySelector(`[data-measure="${label}"]`);

describe("the rate card leads with the answer", () => {
	test("today's rate comes first, then one plain sentence", () => {
		render(<IntelligenceCard analytics={fullAnalytics()} />);

		expect(document.querySelector("[data-rate-line]")).toHaveTextContent("1 USD = 1,363.10 NGN");
		expect(document.querySelector("[data-summary]")).toHaveTextContent(
			"Today's rate is about average for the last 30 days. USD has been slowly gaining against NGN, with moderate day-to-day swings."
		);
	});

	test("says what kind of rate this is, and explains it on tap", async () => {
		const user = userEvent.setup();
		render(<IntelligenceCard analytics={fullAnalytics()} />);

		expect(screen.getByText(/mid-market rate/)).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: /what is the mid-market rate/i }));
		expect(screen.getByRole("note")).toHaveTextContent(/usually give you less/);
	});

	test("falls back to the props when the engine names no pair", () => {
		render(
			<IntelligenceCard
				analytics={fullAnalytics({ base: undefined, quote: undefined })}
				baseCurrency="EUR"
				quoteCurrency="GBP"
			/>
		);
		expect(document.querySelector("[data-rate-line]")).toHaveTextContent("1 EUR = 1,363.10 GBP");
	});

	test("asks for a pair rather than printing a placeholder rate", () => {
		render(<IntelligenceCard analytics={fullAnalytics({ base: undefined, quote: undefined })} />);
		expect(document.querySelector("[data-rate-line]")).toHaveTextContent(
			"Choose two currencies to see their rate"
		);
	});
});

describe("the three measures speak in days and money", () => {
	test("the range says where today sits, with both ends named", () => {
		render(<IntelligenceCard analytics={fullAnalytics()} />);
		const range = within(measure("Last 30 days"));

		expect(range.getByText("About in the middle of its 30-day range")).toBeInTheDocument();
		expect(range.getByText("Today 1,363.10")).toBeInTheDocument();
		expect(range.getByText("1,345.47")).toBeInTheDocument();
		expect(range.getByText("1,380.14")).toBeInTheDocument();
	});

	test("direction names which currency is gaining", () => {
		render(<IntelligenceCard analytics={fullAnalytics()} />);
		const dir = within(measure("Direction"));

		expect(dir.getByText("USD rising against NGN")).toBeInTheDocument();
		expect(
			dir.getByText(
				"+1.3%: 1 USD now buys 16.88 more NGN than 30 days ago. It went up on 16 of the 30 days we could compare."
			)
		).toBeInTheDocument();
	});

	test("a falling pair says so in the same terms", () => {
		render(
			<IntelligenceCard
				analytics={fullAnalytics({
					trend: "strong_downward",
					changePct: -4.2,
					move: { from: 1400, to: 1341.2, abs: -58.8, pct: -4.2 },
				})}
			/>
		);
		const dir = within(measure("Direction"));
		expect(dir.getByText("USD falling sharply against NGN")).toBeInTheDocument();
		expect(dir.getByText(/−4\.2%: 1 USD now buys 58\.80 fewer NGN than 30 days ago/)).toBeInTheDocument();
	});

	test("volatility is a typical day's move, in the quote currency", () => {
		render(<IntelligenceCard analytics={fullAnalytics()} />);
		const vol = within(measure("How much it moves"));

		expect(vol.getByText("Moderate swings")).toBeInTheDocument();
		expect(
			vol.getByText("On a typical day the rate moves about 0.6%, or roughly 8 NGN per USD.")
		).toBeInTheDocument();
	});

	test("no trading-desk words reach the screen", () => {
		const { container } = render(<IntelligenceCard analytics={fullAnalytics()} />);
		const text = container.textContent;
		for (const word of ["session", "annualised", "Mid-range", "Upward", "percentage points", "normalised"]) {
			expect(text).not.toContain(word);
		}
	});

	test("unmeasurable measures read as a dash with when they'll appear, never 0", () => {
		render(<IntelligenceCard analytics={emptyAnalytics()} />);

		for (const label of ["Last 90 days", "Direction", "How much it moves"]) {
			const m = within(measure(label));
			expect(m.getByText("—")).toBeInTheDocument();
			expect(m.getByText("We need 90 days of rates to show this. We have 12 so far.")).toBeInTheDocument();
		}
		expect(screen.queryByText("0")).not.toBeInTheDocument();
	});
});

describe("the score says what it means", () => {
	test("score, band and definition sit together", () => {
		render(<IntelligenceCard analytics={fullAnalytics()} />);

		expect(screen.getByLabelText("Ratevo Trend Score 55 out of 100, Steady")).toBeInTheDocument();
		expect(screen.getByText(/50 means no clear direction, 100 means rising strongly and steadily/)).toBeInTheDocument();
		expect(screen.getByText(/doesn't predict the future/)).toBeInTheDocument();
	});

	test("the parts are closed by default and open in plain words", async () => {
		const user = userEvent.setup();
		render(<IntelligenceCard analytics={fullAnalytics()} />);

		expect(screen.queryByText("How far it moved")).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: /what makes up this score/i }));

		expect(screen.getByText("How far it moved")).toBeInTheDocument();
		expect(screen.getByText("Speeding up or slowing down")).toBeInTheDocument();
		expect(screen.getByText("Steadiness")).toBeInTheDocument();
		expect(screen.getByText("USD gained 1.3% against NGN.")).toBeInTheDocument();
		expect(screen.getByText("Recent moves have been smaller than the earlier ones.")).toBeInTheDocument();
		expect(screen.getByText("Mostly rising. It went up on 16 of the 30 days we could compare.")).toBeInTheDocument();
		// Only the heaviest part is called out; exact weights live in the method.
		expect(screen.getAllByText("big factor")).toHaveLength(1);
		expect(screen.queryByText(/score =/)).not.toBeInTheDocument();
	});

	test("the formula and version are one more tap away, not gone", async () => {
		const user = userEvent.setup();
		render(<IntelligenceCard analytics={fullAnalytics()} />);

		await user.click(screen.getByRole("button", { name: /what makes up this score/i }));
		await user.click(screen.getByRole("button", { name: /how we calculate the score/i }));

		expect(screen.getByText(/score = 0\.30·how far it moved/)).toBeInTheDocument();
		expect(screen.getByText(/version 1\.0\.0/)).toBeInTheDocument();
	});

	test("a withheld score says it isn't ready and offers no breakdown", () => {
		render(<IntelligenceCard analytics={emptyAnalytics()} />);

		expect(screen.getByText("Not ready yet")).toBeInTheDocument();
		expect(screen.getByText(/We need a few more days of rates/)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /what makes up this score/i })).not.toBeInTheDocument();
	});

	test("a shorter window than asked for is stated under the score", () => {
		render(
			<IntelligenceCard
				analytics={fullAnalytics({ measured: { requested: 90, spanDays: 30, substituted: true } })}
			/>
		);
		expect(
			screen.getByText("Based on the last 30 days, because we don't have 90 days of rates yet.")
		).toBeInTheDocument();
	});
});

describe("on a phone", () => {
	test("the details fold behind one button so the converter is reachable", async () => {
		const user = userEvent.setup();
		render(<IntelligenceCard analytics={fullAnalytics()} />);

		const details = document.querySelector("[data-details]");
		expect(details.className).toMatch(/\bhidden\b/);
		expect(details.className).toMatch(/sm:block/);

		const toggle = screen.getByRole("button", { name: "See the details" });
		expect(toggle.className).toMatch(/sm:hidden/);
		await user.click(toggle);
		expect(details.className).not.toMatch(/(^|\s)hidden(\s|$)/);
		expect(screen.getByRole("button", { name: "Hide the details" })).toHaveAttribute("aria-expanded", "true");
	});
});
