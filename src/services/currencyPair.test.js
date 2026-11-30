import { describe, it, expect } from "vitest";
import { pickTargetCurrency, selectCurrency } from "./currencyPair";

const currencies = { USD: {}, EUR: {}, GBP: {}, NGN: {}, JPY: {} };

describe("pickTargetCurrency", () => {
	it("uses the visitor's currency when it differs from the base", () => {
		expect(
			pickTargetCurrency({ detected: "NGN", currencies, fromCurrency: "USD" })
		).toEqual({ currency: "NGN", unsupportedDetected: null });
	});

	it("does not open a US visitor on USD → USD", () => {
		const { currency, unsupportedDetected } = pickTargetCurrency({
			detected: "USD",
			currencies,
			fromCurrency: "USD",
		});
		expect(currency).toBe("EUR");
		expect(unsupportedDetected).toBeNull();
	});

	it("skips EUR when EUR is already the base", () => {
		expect(
			pickTargetCurrency({ detected: "EUR", currencies, fromCurrency: "EUR" }).currency
		).toBe("GBP");
	});

	it("falls back when the location could not be resolved", () => {
		expect(
			pickTargetCurrency({ detected: undefined, currencies, fromCurrency: "USD" })
		).toEqual({ currency: "EUR", unsupportedDetected: null });
	});

	it("reports an unsupported visitor currency so the app can say so", () => {
		expect(
			pickTargetCurrency({ detected: "XYZ", currencies, fromCurrency: "USD" })
		).toEqual({ currency: "EUR", unsupportedDetected: "XYZ" });
	});

	it("skips fallbacks we do not support", () => {
		expect(
			pickTargetCurrency({
				detected: "USD",
				currencies: { USD: {}, JPY: {} },
				fromCurrency: "USD",
			}).currency
		).toBe("JPY");
	});

	it("never returns the base, even with no supported fallback", () => {
		expect(
			pickTargetCurrency({ detected: "EUR", currencies: { EUR: {} }, fromCurrency: "EUR" })
				.currency
		).toBe("USD");
		expect(
			pickTargetCurrency({ detected: "USD", currencies: {}, fromCurrency: "USD" }).currency
		).toBe("EUR");
	});
});

describe("selectCurrency", () => {
	const pair = { from: "USD", to: "EUR" };

	it("changes only the picked side when the currencies differ", () => {
		expect(selectCurrency(pair, "from", "GBP")).toEqual({
			from: "GBP",
			to: "EUR",
			swapped: false,
		});
		expect(selectCurrency(pair, "to", "NGN")).toEqual({
			from: "USD",
			to: "NGN",
			swapped: false,
		});
	});

	it("swaps when the first picker is set to the second's currency", () => {
		expect(selectCurrency(pair, "from", "EUR")).toEqual({
			from: "EUR",
			to: "USD",
			swapped: true,
		});
	});

	it("swaps when the second picker is set to the first's currency", () => {
		expect(selectCurrency(pair, "to", "USD")).toEqual({
			from: "EUR",
			to: "USD",
			swapped: true,
		});
	});

	it("re-picking a side's own currency changes nothing", () => {
		expect(selectCurrency(pair, "from", "USD")).toEqual({ ...pair, swapped: false });
		expect(selectCurrency(pair, "to", "EUR")).toEqual({ ...pair, swapped: false });
	});

	it("does not swap into an empty side before the second picker is set", () => {
		expect(selectCurrency({ from: "USD", to: "" }, "from", "GBP")).toEqual({
			from: "GBP",
			to: "",
			swapped: false,
		});
	});
});
