import { describe, test, expect, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider } from "./AuthProvider";
import { useAuth } from "./useAuth";
import { authErrorMessage, cleanCode, isCompleteCode, isPlausibleEmail } from "./authMessages";
import { makeSupabaseClient } from "../services/supabaseClient";
import AccountPage from "../features/account/AccountPage";
import AppNav from "../components/AppNav";
import { ROUTES } from "../hooks/useHashRoute";

/**
 * A stand-in for the Supabase client: just the five auth calls Ratevo uses.
 * `emit` plays the part of Supabase announcing a sign-in or sign-out.
 */
function fakeClient({ session = null, sendError = null, verifyError = null } = {}) {
	let listener = null;
	const client = {
		auth: {
			getSession: vi.fn(async () => ({ data: { session } })),
			onAuthStateChange: vi.fn((cb) => {
				listener = cb;
				return { data: { subscription: { unsubscribe: vi.fn() } } };
			}),
			signInWithOtp: vi.fn(async () => ({ error: sendError })),
			verifyOtp: vi.fn(async ({ email }) => {
				if (verifyError) return { error: verifyError };
				listener?.("SIGNED_IN", { user: { id: "u1", email } });
				return { error: null };
			}),
			signOut: vi.fn(async () => {
				listener?.("SIGNED_OUT", null);
				return { error: null };
			}),
		},
		emit: (event, s) => act(() => listener?.(event, s)),
	};
	return client;
}

function Status() {
	const { status, user } = useAuth();
	return <p>{status}{user ? ` ${user.email}` : ""}</p>;
}

describe("the Supabase client", () => {
	test("is left out when the keys are missing, so the app runs without accounts", () => {
		expect(makeSupabaseClient(undefined, "key")).toBeNull();
		expect(makeSupabaseClient("https://x.supabase.co", "")).toBeNull();
	});
});

describe("sign-in messages", () => {
	test("checks emails and codes before asking Supabase", () => {
		expect(isPlausibleEmail(" ada@example.com ")).toBe(true);
		expect(isPlausibleEmail("ada@example")).toBe(false);
		expect(cleanCode("12 34-56")).toBe("123456");
		expect(isCompleteCode("12345")).toBe(false);
		expect(isCompleteCode("123456")).toBe(true);
	});

	test("never shows Supabase's developer wording", () => {
		expect(authErrorMessage({ code: "otp_expired", message: "Token has expired or is invalid" }, "code")).toMatch(
			/didn't work/
		);
		expect(authErrorMessage({ code: "over_email_send_rate_limit", status: 429 }, "email")).toMatch(/Wait a minute/);
		expect(authErrorMessage({ name: "AuthRetryableFetchError", status: 0 }, "email")).toMatch(/connection/);
		expect(authErrorMessage({ code: "something_new", message: "x" }, "email")).toMatch(/try again/);
		expect(authErrorMessage(null)).toBeNull();
	});
});

describe("the session holder", () => {
	test("reads as disabled with no client", () => {
		render(
			<AuthProvider client={null}>
				<Status />
			</AuthProvider>
		);
		expect(screen.getByText("disabled")).toBeInTheDocument();
	});

	test("picks up a session saved on an earlier visit", async () => {
		const client = fakeClient({ session: { user: { id: "u1", email: "ada@example.com" } } });
		render(
			<AuthProvider client={client}>
				<Status />
			</AuthProvider>
		);
		expect(screen.getByText("loading")).toBeInTheDocument();
		expect(await screen.findByText("signedIn ada@example.com")).toBeInTheDocument();
	});

	test("follows sign-out from another tab", async () => {
		const client = fakeClient({ session: { user: { id: "u1", email: "ada@example.com" } } });
		render(
			<AuthProvider client={client}>
				<Status />
			</AuthProvider>
		);
		await screen.findByText("signedIn ada@example.com");
		client.emit("SIGNED_OUT", null);
		expect(screen.getByText("signedOut")).toBeInTheDocument();
	});
});

describe("the account page", () => {
	function renderPage(client) {
		return render(
			<AuthProvider client={client}>
				<AccountPage />
			</AuthProvider>
		);
	}

	test("says plainly when accounts aren't switched on", () => {
		renderPage(null);
		expect(screen.getByText(/isn’t switched on yet/)).toBeInTheDocument();
		expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
	});

	test("signs in with an emailed code, no password", async () => {
		const user = userEvent.setup();
		const client = fakeClient();
		renderPage(client);

		await user.type(await screen.findByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		// Signing in never creates an account.
		expect(client.auth.signInWithOtp).toHaveBeenCalledWith({
			email: "ada@example.com",
			options: { shouldCreateUser: false },
		});

		expect(await screen.findByText("ada@example.com")).toBeInTheDocument();
		expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Send a new code in \d+s/ })).toBeDisabled();

		// The last digit signs in by itself; no button press needed.
		await user.type(screen.getByLabelText("Code"), "123456");
		expect(client.auth.verifyOtp).toHaveBeenCalledWith({ email: "ada@example.com", token: "123456", type: "email" });

		expect(await screen.findByRole("heading", { name: "Your account" })).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Sign out" }));
		expect(await screen.findByRole("heading", { name: "Sign in to Ratevo" })).toBeInTheDocument();
	});

	test("catches a mistyped email without calling Supabase", async () => {
		const user = userEvent.setup();
		const client = fakeClient();
		renderPage(client);
		await user.type(await screen.findByLabelText("Email"), "ada@");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		expect(screen.getByRole("alert")).toHaveTextContent(/full email address/);
		expect(client.auth.signInWithOtp).not.toHaveBeenCalled();
	});

	test("explains a wrong or expired code and keeps you on the code step", async () => {
		const user = userEvent.setup();
		const client = fakeClient({ verifyError: { code: "otp_expired", status: 403, message: "Token has expired or is invalid" } });
		renderPage(client);
		await user.type(await screen.findByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		await user.type(await screen.findByLabelText("Code"), "000000");
		expect(await screen.findByRole("alert")).toHaveTextContent(/didn't work/);
		expect(screen.getByLabelText("Code")).toHaveValue("");
		expect(screen.getByLabelText("Code")).toHaveFocus();
	});

	test("shows the code as one box per digit, and pasting fills them all and signs in", async () => {
		const user = userEvent.setup();
		const client = fakeClient();
		const { container } = renderPage(client);
		await user.type(await screen.findByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));

		const field = await screen.findByLabelText("Code");
		expect(field).toHaveAttribute("autocomplete", "one-time-code");
		expect(container.querySelectorAll(".code-box")).toHaveLength(6);

		await user.click(field);
		await user.paste("Your code: 12 34 56");
		expect(client.auth.verifyOtp).toHaveBeenCalledWith({ email: "ada@example.com", token: "123456", type: "email" });
	});

	test("backspace clears the last box, and a short code asks for the rest", async () => {
		const user = userEvent.setup();
		const client = fakeClient();
		const { container } = renderPage(client);
		await user.type(await screen.findByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));

		const field = await screen.findByLabelText("Code");
		await user.type(field, "1234");
		await user.keyboard("{Backspace}");
		const boxes = [...container.querySelectorAll(".code-box")].map((b) => b.textContent);
		expect(boxes).toEqual(["1", "2", "3", "", "", ""]);

		await user.click(screen.getByRole("button", { name: "Sign in" }));
		expect(screen.getByRole("alert")).toHaveTextContent("Enter all 6 digits");
		expect(client.auth.verifyOtp).not.toHaveBeenCalled();
	});

	test("explains the send limit", async () => {
		const user = userEvent.setup();
		renderPage(fakeClient({ sendError: { code: "over_email_send_rate_limit", status: 429 } }));
		await user.type(await screen.findByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(/Wait a minute/);
	});
});

describe("the account link in the nav", () => {
	const pages = [{ route: ROUTES.home, label: "Today" }];

	test("is hidden when accounts aren't configured", () => {
		render(<AppNav pages={pages} route={ROUTES.home} />);
		expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
	});

	test("offers Sign in, then the account once signed in", async () => {
		const client = fakeClient();
		render(
			<AuthProvider client={client}>
				<AppNav pages={pages} route={ROUTES.home} />
			</AuthProvider>
		);
		expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "#/account");
		client.emit("SIGNED_IN", { user: { id: "u1", email: "ada@example.com" } });
		await waitFor(() =>
			expect(screen.getByRole("link", { name: /signed in as ada@example.com/ })).toHaveAttribute("href", "#/account")
		);
	});
});
