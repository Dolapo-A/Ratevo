import { describe, test, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import PillNav from "./PillNav";
import { ROUTES, useHashRoute } from "../hooks/useHashRoute";

const pages = [
	{ route: ROUTES.home, label: "Converter" },
	{ route: ROUTES.rankings, label: "Currency rankings" },
];

describe("the floating pill navbar", () => {
	test("links to each page", () => {
		render(<PillNav pages={pages} route={ROUTES.home} />);

		expect(screen.getByRole("navigation", { name: "Pages" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Converter" })).toHaveAttribute("href", "#");
		expect(screen.getByRole("link", { name: "Currency rankings" })).toHaveAttribute("href", "#rankings");
	});

	test("marks the page you are on, in the same blue as a selected chip", () => {
		render(<PillNav pages={pages} route={ROUTES.rankings} />);

		const rankings = screen.getByRole("link", { name: "Currency rankings" });
		expect(rankings).toHaveAttribute("aria-current", "page");
		expect(rankings.className).toContain("bg-blue-500");
		expect(screen.getByRole("link", { name: "Converter" })).not.toHaveAttribute("aria-current");
	});

	test("floats at the top while scrolling, and scrolls sideways instead of wrapping as pages are added", () => {
		const many = [...pages, { route: "alerts", label: "Alerts" }, { route: "brief", label: "Daily brief" }];
		render(<PillNav pages={many} route={ROUTES.home} />);

		const nav = screen.getByRole("navigation", { name: "Pages" });
		expect(nav.parentElement.className).toMatch(/\bsticky\b/);
		expect(nav.className).toContain("overflow-x-auto");
		expect(nav.className).toContain("rounded-full");
		expect(screen.getAllByRole("link")).toHaveLength(many.length + 1);
		screen.getAllByRole("link").forEach((link) => expect(link.className).toContain("shrink-0"));
	});
});

function RouteProbe() {
	return <p>{useHashRoute()}</p>;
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
			window.location.hash = "#rankings";
			window.dispatchEvent(new HashChangeEvent("hashchange"));
		});
		expect(screen.getByText("rankings")).toBeInTheDocument();

		act(() => {
			window.location.hash = "#nothing-here";
			window.dispatchEvent(new HashChangeEvent("hashchange"));
		});
		expect(screen.getByText("home")).toBeInTheDocument();
	});
});
