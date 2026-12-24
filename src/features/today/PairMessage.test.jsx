import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { OlderRatesNotice, RatesFailed, UnknownPair } from "./PairMessage";
import { PairHero } from "./PairView";
import YourCurrencies from "./YourCurrencies";
import { pickOption } from "../../test/pick";
import { LOCAL_CURRENCIES } from "../../config/supportedCurrencies";

describe("what the page says when it can't show a pair", () => {
	test("names every wrong code, or only the wrong one, and keeps the right one chosen", () => {
		const onPick = vi.fn();
		const { container, rerender } = render(
			<UnknownPair base="XXX" quote="YYY" codes={["XXX", "YYY"]} currencies={LOCAL_CURRENCIES} onPick={onPick} />
		);
		expect(screen.getByRole("heading")).toHaveTextContent("We don’t recognise XXX or YYY");
		rerender(<UnknownPair base="USD" quote="YYY" codes={["YYY"]} currencies={LOCAL_CURRENCIES} onPick={onPick} />);
		expect(screen.getByRole("heading")).toHaveTextContent(/^We don’t recognise YYY$/);
		pickOption(container, "To", "NGN");
		expect(onPick).toHaveBeenCalledWith("quote", "NGN");
	});

	test("failed and older each offer Try again", () => {
		const onRetry = vi.fn();
		render(<RatesFailed onRetry={onRetry} />);
		expect(screen.getByRole("alert")).toHaveTextContent("We couldn’t load the ratesCheck your connection and try again.");
		render(<OlderRatesNotice date="23 Dec" onRetry={onRetry} />);
		expect(screen.getByText("We couldn’t get the newest rates. These are from 23 Dec.")).toBeInTheDocument();
		screen.getAllByRole("button", { name: "Try again" }).forEach((b) => fireEvent.click(b));
		expect(onRetry).toHaveBeenCalledTimes(2);
	});

	test("the rate card never mentions history while loading, and keeps the rate when its analysis fails", () => {
		const { container, rerender } = render(<PairHero base="USD" quote="NGN" isLoading />);
		expect(container.textContent).not.toMatch(/history|needs|days of rates/i);
		rerender(<PairHero base="USD" quote="NGN" isLoading isSlow />);
		expect(screen.getByText("Still loading…")).toBeInTheDocument();
		rerender(<PairHero base="USD" quote="NGN" failed currentRate={1398.91711} onRetry={() => {}} />);
		expect(container.querySelector("#pair-rate")).toHaveTextContent("1 USD = 1,398.92 NGN");
		expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
		expect(container.textContent).not.toMatch(/history|needs|days of rates/i);
	});

	test("the save button is off while loading and gone when there is nothing to save", () => {
		const list = (save) => <YourCurrencies pairs={[]} current={{ base: "USD", quote: "NGN" }} onSave={() => {}} onRemove={() => {}} save={save} />;
		const { rerender } = render(list("disabled"));
		expect(screen.getByRole("button", { name: "Save USD → NGN" })).toBeDisabled();
		rerender(list("hidden"));
		expect(screen.queryByRole("button", { name: "Save USD → NGN" })).toBeNull();
		rerender(list("on"));
		expect(screen.getByRole("button", { name: "Save USD → NGN" })).toBeEnabled();
	});
});
