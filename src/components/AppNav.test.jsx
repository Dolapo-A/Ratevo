import { describe, test, expect, vi, afterEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import AppNav from "./AppNav";
import { ROUTES, parseHash, replacePairInUrl, useHashLocation, useHashRoute } from "../hooks/useHashRoute";

const pages = [
	{ route: ROUTES.home, label: "Today" },
	{ route: ROUTES.rankings, label: "Rankings" },
	{ route: ROUTES.compare, label: "Compare" },
];

describe("the app navigation", () => {
	test("links to each page from both the top bar and the phone tab bar", () => {
		render(<AppNav pages={pages} route={ROUTES.home} asOf="5 Dec" />);

		const navs = screen.getAllByRole("navigation", { name: "Pages" });
		expect(navs).toHaveLength(2);
		for (const nav of navs) {
			expect(within(nav).getByRole("link", { name: "Today" })).toHaveAttribute("href", "#/");
			expect(within(nav).getByRole("link", { name: "Rankings" })).toHaveAttribute("href", "#/rankings");
			expect(within(nav).getByRole("link", { name: "Compare" })).toHaveAttribute("href", "#/compare");
		}
		expect(screen.getByText(/Rates for 5 Dec/)).toBeInTheDocument();
	});

	test("marks the page you are on in both bars", () => {
		render(<AppNav pages={pages} route={ROUTES.rankings} />);

		const current = screen.getAllByRole("link", { name: "Rankings" });
		current.forEach((link) => expect(link).toHaveAttribute("aria-current", "page"));
		screen.getAllByRole("link", { name: "Today" }).forEach((link) => expect(link).not.toHaveAttribute("aria-current"));
	});

	test("the tab bar sits at the bottom on phones only", () => {
		render(<AppNav pages={pages} route={ROUTES.home} />);
		const tabBar = screen.getAllByRole("navigation", { name: "Pages" })[1];
		expect(tabBar.className).toMatch(/\bfixed\b/);
		expect(tabBar.className).toMatch(/\bbottom-0\b/);
		expect(tabBar.className).toContain("md:hidden");
	});
});

describe("reading the address", () => {
	test("understands pages, old links and pair links", () => {
		expect(parseHash("")).toEqual({ route: "home", pair: null, period: null });
		expect(parseHash("#rankings")).toEqual({ route: "rankings", pair: null, period: null });
		expect(parseHash("#/rankings")).toEqual({ route: "rankings", pair: null, period: null });
		expect(parseHash("#/alerts")).toEqual({ route: "alerts", pair: null, period: null });
		expect(parseHash("#/compare")).toEqual({ route: "compare", pair: null, period: null });
		expect(parseHash("#/pair/usd-ngn")).toEqual({ route: "home", pair: { base: "USD", quote: "NGN" }, period: null });
	});

	test("a pair link can carry a period, but only one the pair page offers", () => {
		expect(parseHash("#/pair/NGN-USD/90")).toEqual({ route: "home", pair: { base: "NGN", quote: "USD" }, period: 90 });
		expect(parseHash("#/pair/NGN-USD/45").period).toBeNull();
		expect(parseHash("#/pair/NGN-USD/abc").period).toBeNull();
	});

	test("a compare link can carry its pairs and period", () => {
		expect(parseHash("#/compare/usd-ngn,EUR-NGN,bad/90")).toEqual({
			route: "compare",
			pair: null,
			period: 90,
			pairs: [
				{ base: "USD", quote: "NGN" },
				{ base: "EUR", quote: "NGN" },
			],
		});
	});

	test("ignores broken pair links", () => {
		expect(parseHash("#/pair/USD-USD").pair).toBeNull();
		expect(parseHash("#/pair/USDNGN").pair).toBeNull();
		expect(parseHash("#/pair/DOLLAR-NGN").pair).toBeNull();
	});
});

function RouteProbe() {
	return <p>{useHashRoute()}</p>;
}

function PairProbe() {
	const { pair } = useHashLocation();
	return <p>{pair ? `${pair.base}-${pair.quote}` : "none"}</p>;
}

describe("the hash route", () => {
	afterEach(() => {
		window.location.hash = "";
	});

	test("follows the hash, so a page can be linked and the back button works", () => {
		window.scrollTo = vi.fn();
		render(<RouteProbe />);
		expect(screen.getByText("home")).toBeInTheDocument();

		act(() => {
			window.location.hash = "#/rankings";
			window.dispatchEvent(new HashChangeEvent("hashchange"));
		});
		expect(screen.getByText("rankings")).toBeInTheDocument();

		act(() => {
			window.location.hash = "#nothing-here";
			window.dispatchEvent(new HashChangeEvent("hashchange"));
		});
		expect(screen.getByText("home")).toBeInTheDocument();
	});

	test("follows a pair link without resetting the scroll", () => {
		window.scrollTo = vi.fn();
		render(<PairProbe />);
		act(() => {
			window.location.hash = "#/pair/GBP-NGN";
			window.dispatchEvent(new HashChangeEvent("hashchange"));
		});
		expect(screen.getByText("GBP-NGN")).toBeInTheDocument();
		expect(window.scrollTo).not.toHaveBeenCalled();
	});

	test("puts the pair on screen into the address without adding history", () => {
		const replace = vi.spyOn(window.history, "replaceState");
		replacePairInUrl("USD", "GHS");
		expect(replace).toHaveBeenCalledWith(null, "", "#/pair/USD-GHS");
		replace.mockRestore();
	});
});
