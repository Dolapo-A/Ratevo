import { describe, test, expect } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Picker, { currencyOptions } from "./Picker";

const CURRENCIES = currencyOptions({
	USD: { name: "US Dollar" },
	EUR: { name: "Euro" },
	GBP: { name: "British Pound" },
	NGN: { name: "Nigerian Naira" },
	JPY: { name: "Japanese Yen" },
	CHF: { name: "Swiss Franc" },
	CAD: { name: "Canadian Dollar" },
	AUD: { name: "Australian Dollar" },
	ZAR: { name: "South African Rand" },
});

function Harness({ options = CURRENCIES, initial = "USD", ...rest }) {
	const [value, setValue] = useState(initial);
	return (
		<>
			<Picker label="Currency" value={value} onChange={setValue} options={options} {...rest} />
			<p data-testid="value">{value}</p>
		</>
	);
}

const button = () => screen.getByRole("button", { name: /^Currency/ });

describe("Picker", () => {
	test("names itself and its value, and is closed to begin with", () => {
		render(<Harness />);
		expect(button()).toHaveAccessibleName("Currency USD US Dollar");
		expect(button()).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByRole("listbox")).toBeNull();
	});

	test("opens as a popover with search on top and focus in it", async () => {
		render(<Harness />);
		await userEvent.click(button());
		expect(button()).toHaveAttribute("aria-expanded", "true");
		const search = screen.getByRole("combobox");
		expect(search).toHaveFocus();
		expect(screen.getAllByRole("option")).toHaveLength(9);
		expect(screen.getByRole("option", { name: /^USD/ })).toHaveAttribute("aria-selected", "true");
	});

	test("searching by name filters, arrows move, Enter picks and focus returns", async () => {
		render(<Harness />);
		await userEvent.click(button());
		await userEvent.keyboard("dollar");
		expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
			"AUDAustralian Dollar",
			"CADCanadian Dollar",
			"USDUS Dollar",
		]);
		await userEvent.keyboard("{ArrowDown}{Enter}");
		expect(screen.getByTestId("value")).toHaveTextContent("CAD");
		expect(screen.queryByRole("listbox")).toBeNull();
		expect(button()).toHaveFocus();
	});

	test("Escape closes without changing anything", async () => {
		render(<Harness />);
		await userEvent.click(button());
		await userEvent.keyboard("{ArrowDown}{Escape}");
		expect(screen.queryByRole("listbox")).toBeNull();
		expect(screen.getByTestId("value")).toHaveTextContent("USD");
		expect(button()).toHaveFocus();
	});

	test("opens from the keyboard and picks with a click", async () => {
		render(<Harness />);
		button().focus();
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.click(screen.getByRole("option", { name: /^NGN/ }));
		expect(screen.getByTestId("value")).toHaveTextContent("NGN");
	});

	test("a short list has no search, and typing jumps to a match", async () => {
		const regions = ["All regions", "Africa", "Americas", "Europe"].map((l) => ({ value: l, label: l }));
		render(<Harness options={regions} initial="All regions" />);
		await userEvent.click(button());
		expect(screen.queryByRole("combobox")).toBeNull();
		expect(screen.getByRole("listbox")).toHaveFocus();
		await userEvent.keyboard("e{Enter}");
		expect(screen.getByTestId("value")).toHaveTextContent("Europe");
	});

	test("clicking outside closes it", async () => {
		render(<Harness />);
		await userEvent.click(button());
		await userEvent.click(screen.getByTestId("value"));
		expect(screen.queryByRole("listbox")).toBeNull();
	});
});
