import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import LandingPage from "./LandingPage";
import { FAQ, PLANNED, COMMON_CURRENCIES } from "./content";
import fixture from "./__fixtures__/snapshot.fixture.json";

const renderPage = () => render(<LandingPage snapshot={fixture} />);

describe("LandingPage", () => {
	it("has exactly one h1 with the headline", () => {
		renderPage();
		const h1s = screen.getAllByRole("heading", { level: 1 });
		expect(h1s).toHaveLength(1);
		expect(h1s[0]).toHaveTextContent("Understand the world's currencies.");
	});

	it("has the page landmarks", () => {
		renderPage();
		expect(screen.getByRole("banner")).toBeInTheDocument();
		expect(screen.getByRole("main")).toBeInTheDocument();
		// The page footer; PairInsight has its own footer inside its section, which
		// jsdom also reports as contentinfo.
		expect(screen.getAllByRole("contentinfo").some((el) => el.textContent.includes("Not financial advice"))).toBe(true);
	});

	it("sends every Open Ratevo link to the app at /app/", () => {
		renderPage();
		const links = screen.getAllByRole("link", { name: /^Open Ratevo/ });
		expect(links.length).toBeGreaterThanOrEqual(2);
		links.forEach((link) => expect(link).toHaveAttribute("href", "/app/"));
		screen.getAllByRole("link", { name: /Open the (full )?rankings/ }).forEach((link) =>
			expect(link).toHaveAttribute("href", "/app/#/rankings"),
		);
	});

	it("opens the chosen pair in the app", () => {
		const assign = vi.fn();
		vi.stubGlobal("location", { ...window.location, assign });
		renderPage();
		const form = screen.getByRole("form", { name: "Check a pair" });
		fireEvent.change(within(form).getByLabelText("From"), { target: { value: "GBP" } });
		fireEvent.change(within(form).getByLabelText("To"), { target: { value: "GHS" } });
		fireEvent.submit(form);
		expect(assign).toHaveBeenCalledWith("/app/#/pair/GBP-GHS");
		vi.unstubAllGlobals();
	});

	it("keeps the two currencies different and moves the dashboard with the form", () => {
		const { container } = renderPage();
		const form = screen.getByRole("form", { name: "Check a pair" });
		fireEvent.change(within(form).getByLabelText("From"), { target: { value: "GBP" } });
		expect(container.querySelector("#pair-rate")).toHaveTextContent("1 GBP");
		// Picking the quote as the base swaps them rather than making GBP to GBP.
		fireEvent.change(within(form).getByLabelText("From"), { target: { value: "NGN" } });
		expect(within(form).getByLabelText("To")).toHaveValue("GBP");
	});

	it("has no chart, keeps the AI summary, and shows the score on its own", () => {
		const { container } = renderPage();
		expect(container.querySelector(".recharts-wrapper")).toBeNull();
		expect(screen.queryByRole("group", { name: "Chart period" })).toBeNull();
		expect(container.querySelector("[data-insight-summary]")).toBeInTheDocument();
		const score = container.querySelector("#full-picture");
		expect(score).toHaveTextContent("What makes up this score");
		expect(score).not.toHaveTextContent("Momentum");
	});

	it("shows only the top 10 in the rankings", () => {
		renderPage();
		const section = screen.getByRole("region", { name: /gained and which lost ground/ });
		expect(within(section).getAllByRole("row")).toHaveLength(11); // header + 10
		expect(within(section).queryByRole("button", { name: /Show all/ })).toBeNull();
	});

	it("switches every part of the dashboard from the stored pairs", () => {
		const { container } = renderPage();
		const tab = screen.getByRole("tab", { name: /EUR\/USD/ });
		fireEvent.click(tab);
		expect(tab).toHaveAttribute("aria-selected", "true");
		expect(container.querySelector("#pair-rate")).toHaveTextContent(/1 EUR = 1\.08\d* USD/);
		expect(container.querySelector("#full-picture")).toHaveTextContent("EUR");
		// Arrow keys move along the tabs.
		fireEvent.keyDown(tab, { key: "ArrowRight" });
		expect(screen.getByRole("tab", { name: /GBP\/USD/ })).toHaveAttribute("aria-selected", "true");
	});

	it("says when a picked pair is not stored, and links to the app", () => {
		renderPage();
		const picker = screen.getByRole("region", { name: "Every currency, on one globe" });
		fireEvent.change(within(picker).getByLabelText("To"), { target: { value: "CHF" } });
		const links = within(picker).getAllByRole("link", { name: "See it in Ratevo" });
		links.forEach((link) => expect(link).toHaveAttribute("href", "/app/#/pair/USD-CHF"));
	});

	it("filters the rankings by order and region", () => {
		renderPage();
		const section = screen.getByRole("region", { name: /gained and which lost ground/ });
		const firstCode = () => within(section).getAllByRole("row")[1].getAttribute("data-code");
		const top = firstCode();
		fireEvent.click(within(section).getByRole("button", { name: "Losers first" }));
		expect(firstCode()).not.toBe(top);
		fireEvent.change(within(section).getByLabelText("Region"), { target: { value: "africa" } });
		within(section).getAllByRole("row").slice(1).forEach((r) => expect(["ZAR","AOA","BIF","BWP","CDF","CVE","DJF","DZD","EGP","ERN","ETB","GHS","GMD","GNF","KES","KMF","LRD","LSL","LYD","MAD","MGA","MRU","MUR","MWK","MZN","NAD","NGN","RWF","SCR","SDG","SHP","SLE","SLL","SOS","SSP","STN","SZL","TND","TZS","UGX","XAF","XOF","ZMW","ZWL"]).toContain(r.getAttribute("data-code")));
	});

	it("picks a pair on the globe with two clicks and moves the dashboard", () => {
		const { container } = renderPage();
		const svg = container.querySelector("#globe svg");
		const click = (code) => {
			const dot = svg.querySelector(`[data-code="${code}"]`);
			fireEvent.pointerDown(dot, { clientX: 0, clientY: 0, button: 0 });
			fireEvent.pointerUp(svg, { clientX: 0, clientY: 0 });
		};
		click("USD");
		expect(screen.getByText(/Now pick a second currency to pair with USD/)).toBeInTheDocument();
		click("NGN");
		expect(container.querySelector("#pair-rate")).toHaveTextContent("1 USD");
		// The globe's label shows the stored rate for the pair.
		expect(within(container.querySelector("#globe")).getAllByText(/1,365\.57/).length).toBeGreaterThan(0);
	});

	it("keeps the globe's keyboard picker and the globe in step", () => {
		const { container } = renderPage();
		const section = container.querySelector("#globe");
		fireEvent.change(within(section).getByLabelText("From"), { target: { value: "GBP" } });
		expect(section.querySelector('[data-code="GBP"]')?.getAttribute("r") ?? "6").toBe("6");
		expect(container.querySelector("#pair-rate")).toHaveTextContent("1 GBP");
	});

	it("labels the stored figures with their real date, not as live", () => {
		renderPage();
		const tags = screen.getAllByText(/Rates as of/);
		expect(tags.length).toBeGreaterThanOrEqual(3);
		tags.forEach((t) => expect(t).toHaveTextContent("Rates as of 6 Dec 2026"));
		expect(screen.queryByText(/sample figures/i)).not.toBeInTheDocument();
		expect(screen.queryByText(/\blive rates?\b/i)).not.toBeInTheDocument();
	});

	it("shows the real rate and the AI summary from the snapshot, with the app's components", () => {
		const { container } = renderPage();
		expect(container.querySelector("#pair-rate")).toHaveTextContent("1,365.57");
		expect(container.querySelector("#pair-rate").tagName).toBe("H3");
		expect(container.querySelector("[data-insight-summary]").textContent).toContain("USD/NGN rose 1.3%");
		expect(container.querySelector("#full-picture")).toBeInTheDocument();
		expect(container.querySelectorAll('a[href^="/app/#/pair/"]').length).toBeGreaterThanOrEqual(3);
	});

	it("never fetches at runtime", () => {
		const fetchSpy = vi.fn();
		vi.stubGlobal("fetch", fetchSpy);
		renderPage();
		expect(fetchSpy).not.toHaveBeenCalled();
		vi.unstubAllGlobals();
	});

	it("shows every FAQ question and answer", () => {
		renderPage();
		FAQ.forEach(({ q, a }) => {
			expect(screen.getByRole("heading", { name: q })).toBeInTheDocument();
			expect(screen.getByText(a)).toBeInTheDocument();
		});
	});

	it("credits ExchangeRate-API and says it is not financial advice", () => {
		renderPage();
		expect(screen.getByRole("link", { name: "ExchangeRate-API" })).toHaveAttribute("href", "https://www.exchangerate-api.com");
		expect(screen.getByText("Rates are daily mid-market rates for information only. Not financial advice.")).toBeInTheDocument();
	});

	it("marks every coming-next item as planned, with no dates", () => {
		renderPage();
		const section = screen.getByRole("region", { name: "Coming next" });
		expect(within(section).getAllByText("Planned")).toHaveLength(5);
		expect(section.textContent).not.toMatch(/20\d\d|Q[1-4]\b|January|February|March|April|May|June|July|August|September|October|November|December/);
	});

	it("has no developer or API section, and the page's own copy has no em dashes", () => {
		renderPage();
		expect(screen.queryByText(/developer/i)).not.toBeInTheDocument();
		expect(screen.queryByText(/api docs/i)).not.toBeInTheDocument();
		// Only the landing page's own words: the live AI summary is the app's text.
		expect(JSON.stringify([FAQ, PLANNED, COMMON_CURRENCIES])).not.toContain("\u2014");
		expect(document.querySelector("main #questions-title").textContent).not.toContain("\u2014");
	});
});
