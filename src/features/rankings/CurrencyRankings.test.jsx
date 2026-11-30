import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CurrencyRankings from "./CurrencyRankings";

function payload(period = 30) {
	return {
		base: "USD",
		period,
		startDate: "2026-10-30",
		endDate: "2026-11-29",
		spanDays: 30,
		averageChangePct: -1.05,
		rows: [
			{ rank: 1, code: "UGX", name: "Ugandan Shilling", changePct: 4.96, rateThen: 3700, rateNow: 3525 },
			{ rank: 2, code: "USD", name: "US Dollar", isBase: true, changePct: null, rateThen: 1, rateNow: 1 },
			{ rank: 3, code: "NGN", name: "Nigerian Naira", changePct: -1.24, rateThen: 1346.22, rateNow: 1363.1 },
			{ rank: 4, code: "COP", name: "Colombian Peso", changePct: -11.49, rateThen: 3900, rateNow: 4400 },
		],
	};
}

let calls;

beforeEach(() => {
	calls = [];
	vi.stubGlobal("fetch", async (url) => {
		calls.push(String(url));
		const period = Number(new URL(String(url)).searchParams.get("period"));
		if (period === 365) {
			return { ok: false, status: 503, json: async () => ({ code: "insufficient_history" }) };
		}
		return { ok: true, status: 200, json: async () => payload(period) };
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

function renderIt() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<CurrencyRankings currencies={{ USD: {}, EUR: {}, NGN: {} }} />
		</QueryClientProvider>
	);
}

const codesInTable = () =>
	within(screen.getByRole("table"))
		.getAllByRole("row")
		.slice(1)
		.map((tr) => tr.getAttribute("data-code"));

describe("CurrencyRankings", () => {
	test("lists currencies weakest first, without the comparison currency", async () => {
		renderIt();
		await screen.findByRole("table");
		expect(codesInTable()).toEqual(["COP", "NGN", "UGX"]);
		expect(screen.getByText("−11.49%")).toBeInTheDocument();
		expect(screen.getByText(/The typical currency fell/)).toBeInTheDocument();
	});

	test("the order toggle flips the table", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "Strongest first" }));
		expect(codesInTable()).toEqual(["UGX", "NGN", "COP"]);
	});

	test("search narrows the table and offers a way back when nothing matches", async () => {
		renderIt();
		await screen.findByRole("table");
		const box = screen.getByRole("searchbox");
		await userEvent.type(box, "naira");
		expect(codesInTable()).toEqual(["NGN"]);
		await userEvent.clear(box);
		await userEvent.type(box, "zzz");
		expect(screen.getByText(/No currencies match/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
		expect(codesInTable()).toEqual(["COP", "NGN", "UGX"]);
	});

	test("the region filter keeps only that region", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.selectOptions(screen.getByLabelText("Region"), "africa");
		expect(codesInTable()).toEqual(["NGN", "UGX"]);
	});

	test("changing period and comparison currency refetches", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "90D" }));
		await userEvent.selectOptions(screen.getByLabelText("Compared with"), "EUR");
		await screen.findByRole("table");
		expect(calls.some((u) => u.includes("period=90"))).toBe(true);
		expect(calls.some((u) => u.includes("base=EUR"))).toBe(true);
	});

	test("says plainly when there is not enough history for the period", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "1Y" }));
		expect(await screen.findByText(/isn.t enough saved history/)).toBeInTheDocument();
	});
});
