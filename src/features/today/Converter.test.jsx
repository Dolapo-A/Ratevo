import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import Converter from "./Converter";
import { LOCAL_CURRENCIES } from "../../config/supportedCurrencies";
import { readAmount } from "../../services/readAmount";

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

/** The converter with the page's state, at a rate of 2 so results are easy to check. */
function Live({ start = "" }) {
	const [amount, setAmount] = useState(start);
	const { value } = readAmount(amount);
	return (
		<Converter
			amount={amount}
			onAmountChange={setAmount}
			fromCurrency="USD"
			toCurrency="NGN"
			currencies={LOCAL_CURRENCIES}
			conversionRate={2}
			convertedAmount={value === null ? null : value * 2}
			onSelect={() => () => {}}
			onSwap={() => {}}
		/>
	);
}
const field = () => screen.getByLabelText("You convert");
const result = (c) => c.querySelector("output").textContent;
const readLine = (c) => c.querySelector("[data-amount-read]")?.textContent ?? null;

describe("typing an amount", () => {
	const ROWS = [
		["1,50", "1.50", "3.00"],
		["1,5", "1.5", "3.00"],
		["1234,56", "1,234.56", "2,469.12"],
		["1.234,56", "1,234.56", "2,469.12"],
		["1.234.567", "1,234,567", "2,469,134.00"],
		["1,234.56", "1,234.56", "2,469.12"],
		["1 500", "1,500", "3,000.00"],
		["1.500", "1.500", "3.00"],
	];
	test.each(ROWS)("%s, typed and pasted, converts what was meant", async (typed, read, converted) => {
		const user = userEvent.setup();
		for (const enter of ["type", "paste"]) {
			const { container, unmount } = render(<Live />);
			await user.click(field());
			await (enter === "type" ? user.keyboard(typed) : user.paste(typed));
			// Exactly what was entered stays in the field.
			expect(field()).toHaveValue(typed);
			expect(readLine(container)).toBe(`${read} USD =`);
			expect(result(container)).toBe(`${converted}NGN`);
			unmount();
		}
	});

	test("commas go in on the way out and come out on the way back, so deleting a digit is safe", async () => {
		const user = userEvent.setup();
		const { container } = render(<Live />);
		await user.click(field());
		await user.keyboard("1500");
		expect(field()).toHaveValue("1500");
		await user.tab();
		expect(field()).toHaveValue("1,500");
		await user.click(field());
		expect(field()).toHaveValue("1500");
		await user.keyboard("{End}{Backspace}");
		expect(field()).toHaveValue("150");
		expect(readLine(container)).toBe("150 USD =");
	});

	test("an amount it can't read gives no result at once, and a message after a pause", () => {
		vi.useFakeTimers();
		const { container } = render(<Live start="2" />);
		fireEvent.focus(field());
		fireEvent.change(field(), { target: { value: "2k" } });
		expect(result(container)).toBe("—NGN");
		expect(readLine(container)).toBeNull();
		act(() => vi.advanceTimersByTime(400));
		expect(field()).not.toHaveAttribute("aria-invalid");
		// Still typing: the wait starts again.
		fireEvent.change(field(), { target: { value: "2kk" } });
		act(() => vi.advanceTimersByTime(400));
		expect(field()).not.toHaveAttribute("aria-invalid");
		act(() => vi.advanceTimersByTime(150));
		expect(field()).toHaveAttribute("aria-invalid", "true");
		expect(field()).toHaveAccessibleDescription("Use numbers only, like 1,500 or 1500.50");
		fireEvent.blur(field());
		expect(field()).toHaveValue("2kk");
		fireEvent.change(field(), { target: { value: "−50" } });
		act(() => vi.advanceTimersByTime(550));
		expect(field()).toHaveAccessibleDescription("Enter an amount above zero");
		fireEvent.change(field(), { target: { value: "" } });
		act(() => vi.advanceTimersByTime(550));
		expect(field()).not.toHaveAttribute("aria-invalid");
		expect(result(container)).toBe("—NGN");
	});
});
