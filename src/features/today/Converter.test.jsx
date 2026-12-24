import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import Converter from "./Converter";
import { LOCAL_CURRENCIES } from "../../config/supportedCurrencies";

const make = (amount, rate = 1398.91711) => (
	<Converter
		amount={amount}
		onAmountChange={() => {}}
		fromCurrency="USD"
		toCurrency="NGN"
		currencies={LOCAL_CURRENCIES}
		conversionRate={rate}
		convertedAmount={Number(amount) * rate}
		onSelect={() => () => {}}
		onSwap={() => {}}
	/>
);
afterEach(() => vi.useRealTimers());

describe("the converter", () => {
	test("tabs through amount currency, amount, swap, result currency", () => {
		const { container } = render(make("100"));
		const names = [...container.querySelectorAll("button, input")].map((el) => el.id || el.getAttribute("aria-label") || el.textContent);
		expect(names).toHaveLength(4);
		expect(names[1]).toBe("convert-amount");
		expect(names[2]).toMatch(/^Swap currencies/);
		expect(document.activeElement).toBe(document.body);
	});

	test("shows the result on every key but only reads it out once typing pauses", () => {
		vi.useFakeTimers();
		const { container, rerender } = render(make("2"));
		act(() => vi.advanceTimersByTime(600));
		rerender(make("25"));
		act(() => vi.advanceTimersByTime(300));
		rerender(make("250"));
		act(() => vi.advanceTimersByTime(300));
		expect(container.querySelector("output")).toHaveTextContent("349,729.28");
		const spoken = container.querySelector("[data-spoken-result]");
		expect(spoken).toHaveTextContent("2 USD is 2,797.83 NGN");
		act(() => vi.advanceTimersByTime(250));
		expect(spoken).toHaveTextContent("250 USD is 349,729.28 NGN");
	});
});
