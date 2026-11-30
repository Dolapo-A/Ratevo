import { describe, test, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import SidePanel from "./SidePanel";
import { ROUTES, useHashRoute } from "../hooks/useHashRoute";

const pages = [
	{ route: ROUTES.home, label: "Converter" },
	{ route: ROUTES.rankings, label: "Currency rankings" },
];

/** The panel with its menu button, wired the way App wires it. */
function Harness({ route = ROUTES.home }) {
	const [open, setOpen] = useState(false);
	const ref = useRef(null);
	return (
		<>
			<button ref={ref} type="button" onClick={() => setOpen(true)}>
				Open menu
			</button>
			<SidePanel open={open} onClose={() => setOpen(false)} route={route} pages={pages} returnFocusTo={ref} />
		</>
	);
}

const panel = () => document.getElementById("side-panel");

describe("the side panel", () => {
	test("is closed until the menu button opens it", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		expect(panel().className).toContain("-translate-x-full");
		await user.click(screen.getByRole("button", { name: "Open menu" }));
		expect(panel().className).toContain("translate-x-0");
		expect(screen.getByRole("button", { name: "Close menu" })).toHaveFocus();
	});

	test("closes from its button, the backdrop, and Escape, and hands focus back", async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const open = screen.getByRole("button", { name: "Open menu" });

		await user.click(open);
		await user.click(screen.getByRole("button", { name: "Close menu" }));
		expect(panel().className).toContain("-translate-x-full");
		expect(open).toHaveFocus();

		await user.click(open);
		await user.click(screen.getByTestId("side-panel-backdrop"));
		expect(panel().className).toContain("-translate-x-full");

		await user.click(open);
		await user.keyboard("{Escape}");
		expect(panel().className).toContain("-translate-x-full");
	});

	test("links to each page and marks the current one", async () => {
		const user = userEvent.setup();
		render(<Harness route={ROUTES.rankings} />);
		await user.click(screen.getByRole("button", { name: "Open menu" }));

		expect(screen.getByRole("link", { name: "Converter" })).toHaveAttribute("href", "#");
		const rankings = screen.getByRole("link", { name: "Currency rankings" });
		expect(rankings).toHaveAttribute("href", "#rankings");
		expect(rankings).toHaveAttribute("aria-current", "page");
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
