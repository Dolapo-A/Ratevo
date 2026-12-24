import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import YourCurrencies from "./YourCurrencies";

vi.mock("../../hooks/useAnalytics", () => ({
	useAnalytics: (base) => ({
		analytics: base === "NGN" ? { currentRate: 0.000715, change: { 30: -1.34 }, score: 33 } : base === "USD" ? { currentRate: 1369.03, change: { 30: 1.67 }, score: 72 } : { currentRate: 1776.23, change: { 30: -2.08 }, score: 51 },
		isLoading: false,
	}),
}));
vi.mock("../../hooks/useConversionHistory", () => ({
	useConversionHistory: () => ({ history: { data: [{ value: 1 }, { value: 2 }, { value: 1.5 }] } }),
}));

const pairs = [
	{ base: "USD", quote: "NGN" },
	{ base: "GBP", quote: "NGN" },
];

describe("Your currencies", () => {
	test("lists each saved pair as a link with its rate, 30-day change and score", () => {
		render(<YourCurrencies pairs={pairs} current={pairs[0]} isCurrentSaved onSave={() => {}} onRemove={() => {}} />);

		const usd = screen.getByRole("link", { name: /USD to NGN, 1 USD = 1,369.03 NGN, \+1.67% in 30 days, Ratevo Trend Score 72/ });
		expect(usd).toHaveAttribute("href", "#/pair/USD-NGN");
		expect(usd).toHaveAttribute("aria-current", "true");
		expect(screen.getByRole("link", { name: /GBP to NGN.*−2.08% in 30 days/ })).not.toHaveAttribute("aria-current");
		expect(screen.queryByRole("button", { name: /^Save/ })).not.toBeInTheDocument();
	});

	test("a pair saved both ways round shows each direction's own figures", () => {
		const both = [pairs[0], { base: "NGN", quote: "USD" }];
		render(<YourCurrencies pairs={both} current={both[0]} isCurrentSaved onSave={() => {}} onRemove={() => {}} />);

		expect(screen.getByRole("link", { name: /USD to NGN.*\+1.67% in 30 days, Ratevo Trend Score 72/ })).toBeInTheDocument();
		const reversed = screen.getByRole("link", { name: /NGN to USD, 1 NGN = 0.0007150 USD, −1.34% in 30 days, Ratevo Trend Score 33/ });
		expect(reversed).toHaveTextContent("0.0007150");
		expect(reversed).not.toHaveTextContent("1 USD =");
	});

	test("removes a pair, and offers to save the pair on screen when it isn't saved", () => {
		const onRemove = vi.fn();
		const onSave = vi.fn();
		const current = { base: "EUR", quote: "NGN" };
		render(<YourCurrencies pairs={pairs} current={current} isCurrentSaved={false} onSave={onSave} onRemove={onRemove} />);

		fireEvent.click(screen.getByRole("button", { name: "Remove GBP to NGN from your currencies" }));
		expect(onRemove).toHaveBeenCalledWith(pairs[1]);

		fireEvent.click(screen.getByRole("button", { name: "Save EUR → NGN" }));
		expect(onSave).toHaveBeenCalledWith(current);
	});

	test("explains what the list is for when it is empty", () => {
		render(<YourCurrencies pairs={[]} current={{ base: "USD", quote: "NGN" }} isCurrentSaved={false} onSave={() => {}} onRemove={() => {}} />);
		expect(screen.getByText(/Save the pairs you check often/)).toBeInTheDocument();
	});
});
