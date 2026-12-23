import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import { pickOption, pickerButton } from "../../test/pick";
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

const VOL = { UGX: 8.2, NGN: 3.1, COP: 14.7 };

function withVolatility(body) {
	return {
		...body,
		volatility: { from: "2026-10-30", to: "2026-11-29", datesRecorded: 31, expectedDates: 31 },
		rows: body.rows.map((r) => ({ ...r, volatilityPct: r.isBase ? null : VOL[r.code] })),
	};
}

let calls;
let bigList = false;

/** 60 currencies, for the pager. */
function bigPayload(period) {
	const rows = Array.from({ length: 60 }, (_, i) => ({
		rank: i + 1,
		code: `C${String(i).padStart(2, "0")}`,
		name: `Currency ${i}`,
		changePct: 30 - i,
		rateThen: 1,
		rateNow: 1,
	}));
	return { ...payload(period), rows };
}

beforeEach(() => {
	calls = [];
	vi.stubGlobal("fetch", async (url) => {
		calls.push(String(url));
		const period = Number(new URL(String(url)).searchParams.get("period"));
		if (period === 365) {
			return { ok: false, status: 503, json: async () => ({ code: "insufficient_history" }) };
		}
		const vol = new URL(String(url)).searchParams.get("include") === "volatility";
		const body = bigList ? bigPayload(period) : payload(period);
		return { ok: true, status: 200, json: async () => (vol ? withVolatility(body) : body) };
	});
});

afterEach(() => {
	bigList = false;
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
		expect(screen.getByText(/the typical currency fell/)).toBeInTheDocument();
	});

	test("keeps the base and period in the headline and explains the direction", async () => {
		renderIt();
		await screen.findByRole("table");
		expect(pickerButton(document.body, "Compared with")).toHaveTextContent("USD");
		expect(document.getElementById("rankings-headline")).toHaveTextContent(/^Value against .* over the last 30 days$/);
		const read = screen.getByText(/How to read this/).closest("details");
		expect(read).toHaveTextContent("how much 1 unit of that currency has gained or lost in value, priced in USD");
		expect(read).toHaveTextContent(/isn.t good or bad/);
	});

	test("clicking a column header sorts by it, and again reverses it", async () => {
		renderIt();
		await screen.findByRole("table");
		const change = screen.getByRole("button", { name: /Change vs USD/ });
		await userEvent.click(change);
		expect(codesInTable()).toEqual(["UGX", "NGN", "COP"]);
		expect(change.closest("th")).toHaveAttribute("aria-sort", "descending");
		await userEvent.click(change);
		expect(codesInTable()).toEqual(["COP", "NGN", "UGX"]);
		await userEvent.click(screen.getByRole("button", { name: /Currency/ }));
		expect(codesInTable()).toEqual(["COP", "NGN", "UGX"]);
	});

	test("the rose / fell filter and the gainers / losers views", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "Rose" }));
		expect(codesInTable()).toEqual(["UGX"]);
		await userEvent.click(screen.getByRole("button", { name: "Fell" }));
		expect(codesInTable()).toEqual(["COP", "NGN"]);
		await userEvent.click(screen.getByRole("button", { name: "Biggest losers" }));
		expect(codesInTable()).toEqual(["COP"]);
		await userEvent.click(screen.getByRole("checkbox", { name: "Include high-inflation currencies" }));
		expect(codesInTable()).toEqual(["COP", "NGN"]);
		await userEvent.click(screen.getByRole("button", { name: "Biggest gainers" }));
		expect(codesInTable()).toEqual(["UGX"]);
	});

	test("top & bottom 10 splits rises from falls", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "Top & bottom 10" }));
		await userEvent.click(screen.getByRole("checkbox", { name: "Include high-inflation currencies" }));
		const rose = screen.getByRole("region", { name: "Rose most against USD" });
		const fell = screen.getByRole("region", { name: "Fell most against USD" });
		expect(within(rose).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["#/pair/UGX-USD/30"]);
		expect(within(fell).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
			"#/pair/COP-USD/30",
			"#/pair/USD-NGN/30",
		]);
	});

	test("the high-inflation view lists them with the figure that put them there", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "Biggest losers" }));
		expect(screen.getByText(/1 left out/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "See them on their own" }));
		expect(codesInTable()).toEqual(["NGN"]);
		expect(screen.getByRole("table")).toHaveTextContent(/Prices rose [\d.]+% in \d{4}/);
		expect(document.querySelector("[data-inflation-rule]")).toHaveTextContent(/10% or more .* IMF/);
	});

	test("rows open the pair, currency first, with the period", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "90D" }));
		await screen.findByRole("table");
		const link = within(screen.getByRole("table")).getAllByRole("link")[0];
		expect(link).toHaveAttribute("href", "#/pair/COP-USD/90");
	});

	test("arrow keys move between rows", async () => {
		renderIt();
		await screen.findByRole("table");
		const links = within(screen.getByRole("table")).getAllByRole("link");
		links[0].focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(document.activeElement).toBe(links[1]);
		await userEvent.keyboard("{End}");
		expect(document.activeElement).toBe(links[links.length - 1]);
		await userEvent.keyboard("{Home}");
		expect(document.activeElement).toBe(links[0]);
	});

	test("most stable asks for volatility and orders by it", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "Most stable" }));
		await screen.findByRole("columnheader", { name: /Volatility/ });
		expect(calls.some((u) => u.includes("include=volatility"))).toBe(true);
		expect(codesInTable()).toEqual(["NGN", "UGX", "COP"]);
		await userEvent.click(screen.getByRole("button", { name: "Most volatile" }));
		expect(codesInTable()).toEqual(["COP", "UGX", "NGN"]);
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
		pickOption(document.body, "Region", "Africa");
		expect(codesInTable()).toEqual(["NGN", "UGX"]);
	});

	test("changing period and comparison currency refetches", async () => {
		renderIt();
		await screen.findByRole("table");
		await userEvent.click(screen.getByRole("button", { name: "90D" }));
		pickOption(document.body, "Compared with", "EUR");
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

	test("pages through a long list, 25 at a time, and back to page 1 on a new filter", async () => {
		bigList = true;
		renderIt();
		await screen.findByRole("table");
		const pager = screen.getByRole("navigation", { name: "Rankings pages" });
		expect(codesInTable()).toHaveLength(25);
		expect(pager).toHaveTextContent("1–25 of 60");
		expect(within(pager).getByRole("button", { name: "Previous page" })).toBeDisabled();
		await userEvent.click(within(pager).getByRole("button", { name: "Page 3" }));
		expect(codesInTable()).toHaveLength(10);
		expect(pager).toHaveTextContent("51–60 of 60");
		expect(within(pager).getByRole("button", { name: "Next page" })).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: "Fell" }));
		expect(pager).toHaveTextContent(/^1–25 of 29/);
	});

	test("rows per page", async () => {
		bigList = true;
		renderIt();
		await screen.findByRole("table");
		pickOption(document.body, "Rows per page", "50");
		expect(codesInTable()).toHaveLength(50);
		expect(screen.getByRole("navigation", { name: "Rankings pages" })).toHaveTextContent("1–50 of 60");
	});
});
