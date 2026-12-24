import { describe, test, expect, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider } from "../../auth/AuthProvider";
import AccountPage from "./AccountPage";
import SaveNotice from "./SaveNotice";
import AlertsPage from "../alerts/AlertsPage";
import { PLANNED } from "../../config/planned";
import { useSavedPairs } from "../../hooks/useSavedPairs";
import { STORAGE_KEY } from "../../services/savedPairs";
import { pairsToImport } from "../../services/accountPairs";
import { firstNameOf } from "../../auth/authMessages";
import { PENDING_MINUTES, readPendingAction, setPendingAction } from "../../services/pendingAction";

/**
 * A stand-in for Supabase: the auth calls Ratevo uses, and a `saved_pairs`
 * table that behaves like the real one for one signed-in person.
 */
function fakeClient({ session = null, rows = [], sendError = null, registered = [], asked = false } = {}) {
	let listener = null;
	// `failing` makes every write to the table fail, as when the connection drops.
	const table = { rows: [...rows], failing: false };
	const launch = { asked, failing: false };
	const client = {
		table,
		launch,
		rpc: vi.fn(async (name, { check_email }) =>
			name === "account_exists" ? { data: registered.includes(check_email), error: null } : { data: null, error: { code: "PGRST202" } }
		),
		auth: {
			getSession: vi.fn(async () => ({ data: { session } })),
			onAuthStateChange: vi.fn((cb) => {
				listener = cb;
				return { data: { subscription: { unsubscribe: vi.fn() } } };
			}),
			signInWithOtp: vi.fn(async () => ({ error: sendError })),
			verifyOtp: vi.fn(async ({ email }) => {
				const user = { id: "u1", email, user_metadata: {} };
				listener?.("SIGNED_IN", { user });
				return { data: { user }, error: null };
			}),
			updateUser: vi.fn(async () => ({ error: null })),
			signInWithOAuth: vi.fn(async () => ({ data: {}, error: null })),
			exchangeCodeForSession: vi.fn(async () => {
				session = { user: { id: "g1", email: "ada@gmail.com", user_metadata: { full_name: "Ada Lovelace" } } };
				return { data: { session }, error: null };
			}),
			signOut: vi.fn(async () => ({ error: null })),
		},
		from: (name) => (name === "alert_launch_requests" ? launchTable(launch) : {
			select: () => {
				const q = {
					order: () => q,
					then: (resolve) => Promise.resolve({ data: [...table.rows], error: null }).then(resolve),
				};
				return q;
			},
			upsert: async (input) => {
				if (table.failing) return { error: { message: "offline" } };
				for (const r of [].concat(input)) {
					if (!table.rows.some((x) => x.base === r.base && x.quote === r.quote)) table.rows.push(r);
				}
				return { error: null };
			},
			delete: () => {
				const where = {};
				const q = {
					eq: (k, v) => {
						where[k] = v;
						return q;
					},
					then: (resolve) => {
						table.rows = table.rows.filter((r) => !(r.base === where.base && r.quote === where.quote));
						return Promise.resolve({ error: null }).then(resolve);
					},
				};
				return q;
			},
		}),
	};
	return client;
}

/** The launch-email table, as one signed-in person sees it: their row or nothing. */
function launchTable(launch) {
	const answer = (data) => (launch.failing ? { data: null, error: { message: "offline" } } : { data, error: null });
	return {
		select: () => ({ limit: async () => answer(launch.asked ? [{ user_id: "u1" }] : []) }),
		insert: async () => {
			if (!launch.failing) launch.asked = true;
			return answer(null);
		},
		delete: () => ({
			eq: async () => {
				if (!launch.failing) launch.asked = false;
				return answer(null);
			},
		}),
	};
}

const signedIn = { user: { id: "u1", email: "ada@example.com", user_metadata: { first_name: "Ada" } } };

beforeEach(() => {
	window.history.replaceState(null, "", "/");
	window.localStorage.clear();
	window.sessionStorage.clear();
	window.location.hash = "";
});

describe("create account", () => {
	test("asks for a first name and email, then creates the account with the name on it", async () => {
		const user = userEvent.setup();
		const client = fakeClient();
		render(
			<AuthProvider client={client}>
				<AccountPage view="create" />
			</AuthProvider>
		);

		expect(await screen.findByRole("heading", { name: "Create your Ratevo account" })).toBeInTheDocument();
		await user.type(screen.getByLabelText("First name"), "  Ada ");
		await user.type(screen.getByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		expect(client.auth.signInWithOtp).toHaveBeenCalledWith({
			email: "ada@example.com",
			options: { shouldCreateUser: true, data: { first_name: "Ada" } },
		});

		await user.type(await screen.findByLabelText("Code"), "123456");
		await waitFor(() => expect(client.auth.updateUser).toHaveBeenCalledWith({ data: { first_name: "Ada" } }));
	});

	test("an email that already has an account is sent to sign in, and no code is sent", async () => {
		const user = userEvent.setup();
		const client = fakeClient({ registered: ["ada@example.com"] });
		render(
			<AuthProvider client={client}>
				<AccountPage view="create" />
			</AuthProvider>
		);
		await user.type(await screen.findByLabelText("First name"), "Ada");
		await user.type(screen.getByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		expect(await screen.findByRole("alert")).toHaveTextContent("There’s already a Ratevo account for ada@example.com");
		expect(screen.getByRole("link", { name: "Sign in instead" })).toHaveAttribute("href", "#/account");
		expect(client.rpc).toHaveBeenCalledWith("account_exists", { check_email: "ada@example.com" });
		expect(client.auth.signInWithOtp).not.toHaveBeenCalled();
	});

	test("if the check can't run, creating an account still works", async () => {
		const user = userEvent.setup();
		const client = fakeClient();
		client.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "function not found" } });
		render(
			<AuthProvider client={client}>
				<AccountPage view="create" />
			</AuthProvider>
		);
		await user.type(await screen.findByLabelText("First name"), "Ada");
		await user.type(screen.getByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		expect(client.auth.signInWithOtp).toHaveBeenCalled();
	});

	test("needs a first name", async () => {
		const user = userEvent.setup();
		const client = fakeClient();
		render(
			<AuthProvider client={client}>
				<AccountPage view="create" />
			</AuthProvider>
		);
		await user.type(await screen.findByLabelText("Email"), "ada@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		expect(screen.getByRole("alert")).toHaveTextContent("Enter your first name.");
		expect(client.auth.signInWithOtp).not.toHaveBeenCalled();
	});

	test("links to and from sign in", async () => {
		const { rerender } = render(
			<AuthProvider client={fakeClient()}>
				<AccountPage view="signin" />
			</AuthProvider>
		);
		expect(await screen.findByRole("link", { name: "Create an account" })).toHaveAttribute("href", "#/account/create");
		rerender(
			<AuthProvider client={fakeClient()}>
				<AccountPage view="create" />
			</AuthProvider>
		);
		expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "#/account");
	});
});

describe("sign in with an email that has no account", () => {
	test("says so and offers to create one", async () => {
		const user = userEvent.setup();
		const client = fakeClient({
			sendError: { code: "otp_disabled", status: 422, message: "Signups not allowed for otp" },
		});
		render(
			<AuthProvider client={client}>
				<AccountPage />
			</AuthProvider>
		);
		await user.type(await screen.findByLabelText("Email"), "new@example.com");
		await user.click(screen.getByRole("button", { name: "Email me a code" }));
		const note = await screen.findByRole("alert");
		expect(note).toHaveTextContent("We couldn’t find an account for new@example.com");
		expect(screen.getAllByRole("link", { name: "Create an account" })[0]).toHaveAttribute("href", "#/account/create");
	});
});

function Pairs({ client }) {
	const saved = useSavedPairs({ client });
	return (
		<div>
			<p data-testid="mode">{saved.mode}</p>
			<p data-testid="pairs">{saved.loading ? "loading" : saved.pairs.map((p) => `${p.base}-${p.quote}`).join(",")}</p>
			<p data-testid="local">{saved.localCount}</p>
			<button type="button" onClick={() => saved.add({ base: "USD", quote: "NGN" }, { amount: "1,50" })}>
				save
			</button>
			<button type="button" onClick={() => saved.remove({ base: "GBP", quote: "NGN" })}>
				remove
			</button>
			<SaveNotice notice={saved.notice} onRetry={saved.retrySave} onDismiss={saved.dismissNotice} />
		</div>
	);
}

describe("saving pairs", () => {
	test("a guest has no list, and Save sends them to sign in with the pair remembered", async () => {
		const user = userEvent.setup();
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify([{ base: "GBP", quote: "NGN" }]));
		const client = fakeClient();
		render(
			<AuthProvider client={client}>
				<Pairs client={client} />
			</AuthProvider>
		);
		await waitFor(() => expect(screen.getByTestId("mode")).toHaveTextContent("guest"));
		expect(screen.getByTestId("pairs")).toHaveTextContent("");
		expect(screen.getByTestId("local")).toHaveTextContent("1");

		await user.click(screen.getByRole("button", { name: "save" }));
		expect(window.location.hash).toBe("#/account");
		expect(readPendingAction()).toEqual({
			pair: { base: "USD", quote: "NGN" },
			amount: "1,50",
			alerts: false,
			returnTo: "#/pair/USD-NGN",
		});
	});

	test("on sign-in, brings this browser's pairs into the account and saves the pending pair", async () => {
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify([{ base: "GBP", quote: "NGN" }, { base: "EUR", quote: "USD" }]));
		setPendingAction({ pair: { base: "USD", quote: "NGN" }, returnTo: "#/pair/USD-NGN" });
		const client = fakeClient({ session: signedIn, rows: [{ base: "EUR", quote: "USD", position: 0 }] });
		render(
			<AuthProvider client={client}>
				<Pairs client={client} />
			</AuthProvider>
		);
		await waitFor(() => expect(screen.getByTestId("pairs")).toHaveTextContent("EUR-USD,GBP-NGN,USD-NGN"));
		expect(client.table.rows.map((r) => `${r.base}-${r.quote}`)).toEqual(["EUR-USD", "GBP-NGN", "USD-NGN"]);
		expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
		// The pair is used once; the page to go back to is still waiting.
		expect(readPendingAction()).toMatchObject({ pair: null, returnTo: "#/pair/USD-NGN" });
	});

	test("signed in, saving and removing change the account", async () => {
		const user = userEvent.setup();
		const client = fakeClient({ session: signedIn, rows: [{ base: "GBP", quote: "NGN", position: 0 }] });
		render(
			<AuthProvider client={client}>
				<Pairs client={client} />
			</AuthProvider>
		);
		await waitFor(() => expect(screen.getByTestId("pairs")).toHaveTextContent("GBP-NGN"));
		await user.click(screen.getByRole("button", { name: "save" }));
		await waitFor(() => expect(client.table.rows).toHaveLength(2));
		await user.click(screen.getByRole("button", { name: "remove" }));
		await waitFor(() => expect(client.table.rows.map((r) => r.base)).toEqual(["USD"]));
		expect(screen.getByTestId("pairs")).toHaveTextContent("USD-NGN");
	});

	test("never imports past the limit or twice", () => {
		const account = Array.from({ length: 11 }, (_, i) => ({ base: "USD", quote: ["NGN", "EUR", "GBP", "JPY", "CAD", "AUD", "CHF", "CNY", "INR", "ZAR", "KES"][i] }));
		expect(pairsToImport(account, [{ base: "USD", quote: "NGN" }, { base: "EUR", quote: "GBP" }, { base: "GBP", quote: "EUR" }])).toEqual([
			{ base: "EUR", quote: "GBP", position: 11 },
		]);
	});
});

describe("after signing in", () => {
	test("goes back to the page that sent them", async () => {
		setPendingAction({ returnTo: "#/pair/USD-NGN" });
		render(
			<AuthProvider client={fakeClient({ session: signedIn })}>
				<AccountPage />
			</AuthProvider>
		);
		await waitFor(() => expect(window.location.hash).toBe("#/pair/USD-NGN"));
		expect(readPendingAction()).toBeNull();
	});

	test("greets them by first name", async () => {
		render(
			<AuthProvider client={fakeClient({ session: signedIn })}>
				<AccountPage />
			</AuthProvider>
		);
		expect(await screen.findByRole("heading", { name: "Hi, Ada" })).toBeInTheDocument();
	});
});

describe("a pair on its way through sign-in", () => {
	const usdNgn = { base: "USD", quote: "NGN" };
	const signInPage = (view, client = fakeClient()) =>
		render(
			<AuthProvider client={client}>
				<AccountPage view={view} />
			</AuthProvider>
		);

	test("both pages name the pair, and Back forgets it", async () => {
		const user = userEvent.setup();
		setPendingAction({ pair: usdNgn, amount: "250", returnTo: "#/pair/USD-NGN/90" });
		const { unmount } = signInPage("signin");
		expect(await screen.findByRole("heading", { name: "Sign in to save USD → NGN" })).toBeInTheDocument();
		unmount();
		signInPage("create");
		expect(await screen.findByRole("heading", { name: "Create an account to save USD → NGN" })).toBeInTheDocument();
		const back = screen.getByRole("link", { name: "Back to USD → NGN" });
		expect(back).toHaveAttribute("href", "#/pair/USD-NGN/90");
		await user.click(back);
		expect(readPendingAction()).toBeNull();
	});

	test("with nothing waiting, the page is the general one", async () => {
		signInPage("signin");
		expect(await screen.findByRole("heading", { name: "Sign in to Ratevo" })).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /^Back to/ })).not.toBeInTheDocument();
	});

	test("is forgotten after 30 minutes", () => {
		setPendingAction({ pair: usdNgn, returnTo: "#/pair/USD-NGN" });
		const now = Date.now();
		const clock = vi.spyOn(Date, "now").mockReturnValue(now + (PENDING_MINUTES - 1) * 60_000);
		expect(readPendingAction().pair).toEqual(usdNgn);
		clock.mockReturnValue(now + PENDING_MINUTES * 60_000 + 1);
		expect(readPendingAction()).toBeNull();
		clock.mockRestore();
	});

	test("keeps only currencies Ratevo has, and only Ratevo pages", () => {
		setPendingAction({ pair: { base: "USD", quote: "XXQ" }, returnTo: "https://example.com/" });
		expect(readPendingAction()).toBeNull();
	});

	const savedAfterSignIn = (client) => {
		setPendingAction({ pair: usdNgn });
		return render(
			<AuthProvider client={client}>
				<Pairs client={client} />
			</AuthProvider>
		);
	};

	test("says it was saved, in a status region, for five seconds", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		try {
			savedAfterSignIn(fakeClient({ session: signedIn }));
			const status = screen.getByRole("status");
			await waitFor(() => expect(status).toHaveTextContent("USD → NGN saved"));
			expect(document.body).toHaveFocus();
			act(() => vi.advanceTimersByTime(4000));
			expect(status).toHaveTextContent("USD → NGN saved");
			act(() => vi.advanceTimersByTime(1100));
			expect(status).toHaveTextContent("");
		} finally {
			vi.useRealTimers();
		}
	});

	test("a pair they already had stays one entry, and says so", async () => {
		const client = fakeClient({ session: signedIn, rows: [{ ...usdNgn, position: 0 }] });
		savedAfterSignIn(client);
		expect(await screen.findByText("USD → NGN is already in your currencies")).toBeInTheDocument();
		expect(client.table.rows).toHaveLength(1);
	});

	test("a failed save stays on screen, and Try again finishes it", async () => {
		const user = userEvent.setup();
		const client = fakeClient({ session: signedIn });
		client.table.failing = true;
		savedAfterSignIn(client);
		expect(await screen.findByText("You’re signed in, but we couldn’t save USD → NGN.")).toBeInTheDocument();
		expect(readPendingAction().pair).toEqual(usdNgn);
		client.table.failing = false;
		await user.click(screen.getByRole("button", { name: "Try again" }));
		expect(await screen.findByText("USD → NGN saved")).toBeInTheDocument();
		expect(client.table.rows).toHaveLength(1);
		expect(readPendingAction()).toBeNull();
	});

	test("dismissing a failed save forgets the pair", async () => {
		const user = userEvent.setup();
		const client = fakeClient({ session: signedIn });
		client.table.failing = true;
		savedAfterSignIn(client);
		await user.click(await screen.findByRole("button", { name: "Dismiss" }));
		expect(screen.getByRole("status")).toHaveTextContent("");
		expect(readPendingAction()).toBeNull();
	});
});

describe("alerts", () => {
	const page = (client) =>
		render(
			<AuthProvider client={client}>
				<AlertsPage client={client} />
			</AuthProvider>
		);

	test("a guest is asked about the launch email, not about an account", async () => {
		const user = userEvent.setup();
		page(fakeClient());
		expect(screen.getByRole("heading", { name: "Alerts are coming" })).toBeInTheDocument();
		const button = await screen.findByRole("link", { name: "Tell me when alerts launch" });
		expect(button).toHaveAttribute("href", "#/account/create");
		expect(screen.getByText(/You’ll need a free account/)).toBeInTheDocument();
		await user.click(button);
		expect(readPendingAction()).toMatchObject({ pair: null, alerts: true, returnTo: "#/alerts" });
	});

	test("the sign-up it leads to says what it is for", async () => {
		setPendingAction({ alerts: true, returnTo: "#/alerts" });
		render(
			<AuthProvider client={fakeClient()}>
				<AccountPage view="create" />
			</AuthProvider>
		);
		expect(await screen.findByRole("heading", { name: "Create an account to hear when alerts launch" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Back to Alerts" })).toHaveAttribute("href", "#/alerts");
	});

	test("after signing up, the request is recorded once", async () => {
		setPendingAction({ alerts: true, returnTo: "#/alerts" });
		const client = fakeClient({ session: signedIn });
		page(client);
		expect(await screen.findByText("Done. We’ll email you once, when alerts launch.")).toBeInTheDocument();
		expect(client.launch.asked).toBe(true);
		expect(readPendingAction()?.alerts ?? false).toBe(false);
	});

	test("having an account isn't asking: it takes one press, and can be undone", async () => {
		const user = userEvent.setup();
		const client = fakeClient({ session: signedIn });
		page(client);
		const button = await screen.findByRole("button", { name: "Tell me when alerts launch" });
		await waitFor(() => expect(button).toBeEnabled());
		expect(client.launch.asked).toBe(false);
		await user.click(button);
		expect(await screen.findByText(/^Done\./)).toBeInTheDocument();
		expect(client.launch.asked).toBe(true);
		await user.click(screen.getByRole("button", { name: "Don’t email me" }));
		expect(await screen.findByRole("button", { name: "Tell me when alerts launch" })).toBeInTheDocument();
		expect(client.launch.asked).toBe(false);
	});

	test("a request that can't be recorded never says Done", async () => {
		const user = userEvent.setup();
		const client = fakeClient({ session: signedIn });
		client.launch.failing = true;
		page(client);
		const button = await screen.findByRole("button", { name: "Tell me when alerts launch" });
		await waitFor(() => expect(button).toBeEnabled());
		await user.click(button);
		expect(await screen.findByRole("alert")).toHaveTextContent("We couldn’t save that");
		expect(screen.queryByText(/^Done\./)).not.toBeInTheDocument();
	});

	test("shows the same planned list as the homepage", () => {
		page(fakeClient());
		for (const p of PLANNED) expect(screen.getByRole("heading", { name: p.title })).toBeInTheDocument();
		expect(screen.getAllByText("Planned")).toHaveLength(PLANNED.length);
	});
});

describe("Google sign-in", () => {
	test("both pages offer Continue with Google, which goes to Google and back to the sign-in page", async () => {
		const user = userEvent.setup();
		window.history.replaceState(null, "", "/app/#/account/create");
		const client = fakeClient();
		render(
			<AuthProvider client={client}>
				<AccountPage view="create" />
			</AuthProvider>
		);
		await user.click(await screen.findByRole("button", { name: "Continue with Google" }));
		expect(client.auth.signInWithOAuth).toHaveBeenCalledWith({
			provider: "google",
			options: { redirectTo: `${window.location.origin}/app/#/account`, queryParams: { prompt: "select_account" } },
		});
	});

	test("coming back with a code signs in and tidies the address bar", async () => {
		window.history.replaceState(null, "", "/app/?code=abc123#/account");
		const client = fakeClient();
		render(
			<AuthProvider client={client}>
				<AccountPage />
			</AuthProvider>
		);
		expect(await screen.findByRole("heading", { name: "Hi, Ada" })).toBeInTheDocument();
		expect(client.auth.exchangeCodeForSession).toHaveBeenCalledWith("abc123");
		expect(window.location.search).toBe("");
		expect(window.location.hash).toBe("#/account");
	});

	test("coming back cancelled says so in plain words", async () => {
		window.history.replaceState(null, "", "/app/?error=access_denied&error_description=The+user+denied#/account");
		const client = fakeClient();
		render(
			<AuthProvider client={client}>
				<AccountPage />
			</AuthProvider>
		);
		expect(await screen.findByRole("alert")).toHaveTextContent("Google sign-in was cancelled");
		expect(client.auth.exchangeCodeForSession).not.toHaveBeenCalled();
		expect(window.location.search).toBe("");
	});

	test("greets Google users by the first name on their profile", () => {
		expect(firstNameOf({ user_metadata: { full_name: "Ada Lovelace" } })).toBe("Ada");
		expect(firstNameOf({ user_metadata: { given_name: "Grace", full_name: "Grace Hopper" } })).toBe("Grace");
		expect(firstNameOf({ user_metadata: { first_name: "Dolapo", full_name: "Someone Else" } })).toBe("Dolapo");
		expect(firstNameOf({ user_metadata: {} })).toBe("");
	});
});
