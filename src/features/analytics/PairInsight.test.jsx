import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PairInsight from "./PairInsight";

/**
 * The card's states. jsdom has no IntersectionObserver, so the card reveals at
 * once here, which is the same path a browser without one takes.
 */

const response = {
	pair: "USD/NGN",
	period: 30,
	insight: {
		summary:
			"Over the last 30 days USD/NGN rose 1.67% to 1369.03 naira per dollar, meaning the US dollar strengthened against the Nigerian naira.",
		trendExplanation: "Ratevo calls this Rising.",
		performanceSummary: "The rise grows with each window: 0.21% over 1 day.",
		keyObservations: ["The rate is 0.81% below its 30-day high, set on 2026-11-24.", "Second fact."],
		historicalContext: "Ratevo holds 353 observations for this pair.",
		confidence: "high",
		disclaimer: "AI-written description of Ratevo's measured data.",
	},
	insightUnavailable: null,
	measured: { coverage: { selectedPeriodMissingDays: 0, selectedPeriodExpectedDays: 31 } },
	provenance: { dataAsOf: "2026-12-05", generatedAt: "2026-12-05T13:54:12Z", cached: true },
};

function unavailable(reason) {
	return { pair: "USD/NGN", period: 30, insight: null, insightUnavailable: reason };
}

describe("PairInsight", () => {
	test("shows the summary under the AI label, with readable figures", () => {
		const { container } = render(<PairInsight response={response} />);
		expect(screen.getByText("AI summary")).toBeInTheDocument();
		const summary = container.querySelector("[data-insight-summary]");
		expect(summary.textContent).toContain("1,369.03");
		expect(summary.textContent).toContain("strengthened against the Nigerian naira.");
		// 1.67% and 1,369.03. "30 days" is the window, not a figure.
		expect([...summary.querySelectorAll(".insight-figure")].map((f) => f.textContent)).toEqual([
			"1.67%",
			"1,369.03",
		]);
	});

	test("says how many days it is based on", () => {
		render(<PairInsight response={response} />);
		// Shown in the header on small screens and the side column on wide ones.
		expect(screen.getAllByText(/31 of 31 days recorded/).length).toBeGreaterThan(0);
	});

	test("counts the days with no rate, without naming a confidence level", () => {
		const gappy = {
			...response,
			insight: { ...response.insight, confidence: "medium" },
			measured: { coverage: { selectedPeriodMissingDays: 5, selectedPeriodExpectedDays: 31 } },
		};
		render(<PairInsight response={gappy} />);
		expect(screen.getAllByText(/26 of 31 days recorded/).length).toBeGreaterThan(0);
		expect(screen.queryByText(/confidence/i)).not.toBeInTheDocument();
	});

	test("a summary from the page's own templates isn't labelled as AI", () => {
		render(<PairInsight response={{ ...response, provenance: { ...response.provenance, writtenBy: "template" } }} />);
		expect(screen.queryByText("AI summary")).not.toBeInTheDocument();
		expect(screen.getByRole("region", { name: "Summary of this currency pair" })).toBeInTheDocument();
	});

	test("keeps the disclaimer and the data date with the text", () => {
		render(<PairInsight response={response} />);
		expect(screen.getAllByText(response.insight.disclaimer).length).toBeGreaterThan(0);
		expect(screen.getAllByText(/Data as of/).length).toBeGreaterThan(0);
	});

	test("opens the full breakdown on request", async () => {
		const user = userEvent.setup();
		render(<PairInsight response={response} />);
		const button = screen.getByRole("button", { name: /Read the full breakdown/ });
		expect(button).toHaveAttribute("aria-expanded", "false");
		await user.click(button);
		expect(screen.getByRole("button", { name: /Show less/ })).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByText("Worth knowing")).toBeInTheDocument();
		// Words are separate spans, so read the list's text rather than one node.
		expect(screen.getAllByRole("listitem").at(-1).textContent).toContain("Second fact.");
	});

	test("shows a loading state while the request is open", () => {
		const { container } = render(<PairInsight isLoading />);
		expect(container.querySelector("[data-insight-loading]")).toBeInTheDocument();
		expect(container.querySelector("section")).toHaveAttribute("aria-busy", "true");
	});

	test("shows a quiet note, not an error, when the daily limit is reached", () => {
		render(<PairInsight response={unavailable("daily_limit_reached")} />);
		expect(screen.getByText(/isn’t available right now/)).toBeInTheDocument();
		expect(screen.queryByText(/error/i)).not.toBeInTheDocument();
	});

	test("renders nothing when the AI is not set up or the currencies match", () => {
		const { container, rerender } = render(<PairInsight response={unavailable("not_configured")} />);
		expect(container).toBeEmptyDOMElement();
		rerender(<PairInsight response={unavailable("same_currency")} />);
		expect(container).toBeEmptyDOMElement();
	});
});
