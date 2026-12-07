import { fireEvent, screen, within } from "@testing-library/react";

/**
 * Chooses `option` in the Picker labelled `label` inside `scope`: opens it,
 * then clicks the option (rendered in <body>, so found through `screen`).
 * Option and label are matched from the start of their names, so "To" never
 * matches "Today" and "GBP" matches "GBP British Pound".
 */
export function pickOption(scope, label, option) {
	const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	fireEvent.click(within(scope).getByRole("button", { name: new RegExp(`^${esc(label)}\\b`) }));
	fireEvent.click(screen.getByRole("option", { name: new RegExp(`^${esc(option)}\\b`) }));
}

/** The Picker button labelled `label` inside `scope`. */
export function pickerButton(scope, label) {
	const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return within(scope).getByRole("button", { name: new RegExp(`^${esc(label)}\\b`) });
}
