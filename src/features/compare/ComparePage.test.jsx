import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import { pickOption } from "../../test/pick";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ComparePage from "./ComparePage";

const RATES = { NGN: [1400, 1414, 1428, 1442], EUR: [0.9, 0.9, 0.909, 0.918], GBP: [0.8, 0.8, 0.8, 0.8] };

let calls;

beforeEach(() => {
	calls = [];
	// recharts' ResponsiveContainer measures with ResizeObserver.
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
	);
	vi.stubGlobal("fetch", async (url) => {
		calls.push(String(url));
		const u = new URL(String(url));
		const a = u.searchParams.get("currencyA");
		const b = u.searchParams.get("currencyB");
		const fwd = RATES[b] && a === "USD";
		const values = fwd ? RATES[b] : RATES[a].map((v) => 1 / v);
		return {
			ok: true,
			status: 200,
			json: async () => ({
				base: a,
				quote: b,
				window: { from: "2026-11-01", to: "2026-11-04", days: 3 },
				data: values.map((value, i) => ({ date: `2026-11-0${i + 1}`, value })),
			}),
		};
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
	window.history.replaceState(null, "", "#/");
});

function renderIt(props = {}) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<ComparePage currencies={{ USD: {}, EUR: {}, NGN: {}, GBP: {} }} {...props} />
		</QueryClientProvider>
	);
}

const legend = () => screen.getByRole("list", { name: "Pairs on the chart" });

describe("ComparePage", () => {
	test("starts from saved pairs and states the baseline and period", async () => {
		renderIt({ savedPairs: [{ base: "USD", quote: "NGN" }, { base: "USD", quote: "EUR" }] });
		expect(await within(legend()).findByText("+3.00%")).toBeInTheDocument();
		expect(within(legend()).getByText("+2.00%")).toBeInTheDocument();
		expect(document.querySelector("[data-baseline]")).toHaveTextContent(/starts at 0% on 1 Nov/);
		expect(screen.getByText(/over the last/).parentElement).toHaveTextContent("90 days");
		expect(window.location.hash).toBe("#/compare/USD-NGN,USD-EUR/90");
	});

	test("index mode rebases to 100", async () => {
		renderIt({ savedPairs: [{ base: "USD", quote: "NGN" }, { base: "USD", quote: "EUR" }] });
		await within(legend()).findByText("+3.00%");
		await userEvent.click(screen.getByRole("button", { name: "Index 100" }));
		expect(within(legend()).getByText("103.00")).toBeInTheDocument();
	});

	test("flip turns a pair round, remove takes it off", async () => {
		renderIt({ savedPairs: [{ base: "USD", quote: "NGN" }, { base: "USD", quote: "EUR" }] });
		await within(legend()).findByText("+3.00%");
		await userEvent.click(screen.getByRole("button", { name: "Flip to NGN → USD" }));
		expect(await within(legend()).findByText("−2.91%")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remove USD → EUR" }));
		expect(within(legend()).queryByText("+2.00%")).toBeNull();
	});

	test("adds a pair from the picker and refuses duplicates", async () => {
		renderIt({ savedPairs: [{ base: "USD", quote: "NGN" }, { base: "USD", quote: "EUR" }] });
		await within(legend()).findByText("+3.00%");
		const add = screen.getByRole("button", { name: "Add pair" });
		expect(add).toBeDisabled(); // USD → EUR is already there
		pickOption(document.body, "To", "GBP");
		await userEvent.click(add);
		expect(await within(legend()).findByText("0.00%")).toBeInTheDocument();
		expect(calls.some((u) => u.includes("currencyB=GBP"))).toBe(true);
	});

	test("the period refetches and carries into Open pair", async () => {
		renderIt({ savedPairs: [{ base: "USD", quote: "NGN" }, { base: "USD", quote: "EUR" }] });
		await within(legend()).findByText("+3.00%");
		await userEvent.click(screen.getByRole("button", { name: "30D" }));
		expect(calls.some((u) => u.includes("period=30"))).toBe(true);
		const open = within(legend()).getAllByRole("link", { name: /Open pair/ })[0];
		expect(open.getAttribute("href")).toMatch(/\/30$/);
	});
});
