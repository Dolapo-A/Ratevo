import { describe, test, expect, vi, afterEach } from "vitest";
import { act, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AuthGlobe, { TOUR } from "./AuthGlobe";

vi.mock("../../services/currencyService", () => ({
	fetchQuote: vi.fn(async (base, quote) => ({ rate: base === "USD" && quote === "NGN" ? 1390.52 : 2 })),
}));

function renderGlobe() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<AuthGlobe />
		</QueryClientProvider>
	);
}

const shownCodes = (container) =>
	[...container.querySelectorAll(".auth-globe-label")].map((el) => el.textContent).join(" ");

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe("the globe beside the sign-in form", () => {
	test("is decoration: hidden from screen readers and takes no input", () => {
		const { container } = renderGlobe();
		const root = container.firstChild;
		expect(root).toHaveAttribute("aria-hidden", "true");
		expect(root.className).toContain("pointer-events-none");
		expect(container.querySelector("a, button, input, [tabindex]")).toBeNull();
	});

	test("shows the first pair and its live rate", async () => {
		const { container, findByText } = renderGlobe();
		expect(shownCodes(container)).toContain("USD");
		expect(shownCodes(container)).toContain("NGN");
		expect(await findByText(/1 USD = 1,390\.52 NGN/)).toBeInTheDocument();
	});

	test("moves on to the next pair", () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
		const { container } = renderGlobe();
		// In steps, so React applies each frame (and starts the next turn) as it would live.
		for (let ms = 0; ms < 8500; ms += 250) {
			act(() => {
				vi.advanceTimersByTime(250);
			});
		}
		const [base, quote] = TOUR[1];
		expect(shownCodes(container)).toContain(base);
		expect(shownCodes(container)).toContain(quote);
	});

	test("holds still on one pair when less motion is asked for", () => {
		vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
			matches: query.includes("reduce"),
			media: query,
			addEventListener() {},
			removeEventListener() {},
			addListener() {},
			removeListener() {},
		}));
		vi.useFakeTimers({ toFake: ["setTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
		const { container } = renderGlobe();
		for (let ms = 0; ms < 20000; ms += 1000) {
			act(() => {
				vi.advanceTimersByTime(1000);
			});
		}
		expect(shownCodes(container)).toContain("NGN");
	});
});
