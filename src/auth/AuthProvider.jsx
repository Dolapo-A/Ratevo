import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./useAuth";
import { supabase as defaultClient } from "../services/supabaseClient";

/**
 * Who is signed in, for the whole app.
 *
 * One provider holds the session so every page asks the same question the same
 * way (`useAuth()`), instead of each one talking to Supabase.
 *
 * `status` is one of:
 *   "disabled"   no Supabase keys in this build; accounts are hidden
 *   "loading"    reading a saved session on page load
 *   "signedOut"
 *   "signedIn"   `user` is set
 *
 * Signing in is two steps with no password: `sendCode(email, options)` emails a
 * one-time code, `verifyCode(email, code, options)` exchanges it for a session.
 * Creating an account is the same two steps with `{ create: true, firstName }`. Each action resolves to `{ error }` (null on success) rather
 * than throwing, so forms can show the problem in place.
 */

export function AuthProvider({ children, client = defaultClient }) {
	const [state, setState] = useState(() =>
		client ? { status: "loading", user: null } : { status: "disabled", user: null }
	);
	// What went wrong coming back from Google, if anything; the sign-in page shows it.
	const [callbackError, setCallbackError] = useState(null);

	useEffect(() => {
		if (!client) return undefined;
		let active = true;

		// Back from Google: swap the one-time code for a session first, then read
		// the session as on any other visit.
		const callback = readOAuthCallback();
		const ready = callback
			? (async () => {
					clearOAuthCallback();
					if (callback.code) {
						const { error } = await client.auth.exchangeCodeForSession(callback.code);
						if (error && active) setCallbackError(error);
					} else if (active) {
						setCallbackError(callback.error);
					}
				})()
			: Promise.resolve();

		// A session saved on an earlier visit, if there is one.
		ready
			.then(() => client.auth.getSession())
			.then(({ data }) => {
				if (!active) return;
				const user = data?.session?.user ?? null;
				setState({ status: user ? "signedIn" : "signedOut", user });
			});

		// Sign-in, sign-out, token refresh, and the same from another tab.
		const { data } = client.auth.onAuthStateChange((_event, session) => {
			if (!active) return;
			const user = session?.user ?? null;
			setState({ status: user ? "signedIn" : "signedOut", user });
		});

		return () => {
			active = false;
			data?.subscription?.unsubscribe();
		};
	}, [client]);

	// `create: false` (signing in) tells Supabase not to make an account for an
	// email it doesn't know, so a typo can't create a stray account; it answers
	// with an error the page turns into "create an account instead?".
	// `create: true` (the create-account page) makes one, with the first name
	// stored on it as user metadata.
	const sendCode = useCallback(
		async (email, { create = false, firstName = "" } = {}) => {
			if (!client) return { error: { code: "auth_disabled" } };
			const name = firstName.trim();
			const { error } = await client.auth.signInWithOtp({
				email: email.trim(),
				options: create
					? { shouldCreateUser: true, data: name ? { first_name: name } : undefined }
					: { shouldCreateUser: false },
			});
			return { error: error ?? null };
		},
		[client]
	);

	const verifyCode = useCallback(
		async (email, code, { firstName = "" } = {}) => {
			if (!client) return { error: { code: "auth_disabled" } };
			const { data, error } = await client.auth.verifyOtp({
				email: email.trim(),
				token: code,
				type: "email",
			});
			if (error) return { error };
			// Someone who used "Create account" with an email that already had an
			// account is simply signed in; give that account the name if it has none.
			const name = firstName.trim();
			if (name && !data?.user?.user_metadata?.first_name) {
				await client.auth.updateUser({ data: { first_name: name } });
			}
			return { error: null };
		},
		[client]
	);

	// Whether an email already has a finished account (supabase/account_exists.sql).
	// `exists` is null when it can't be told (function not installed, network),
	// and the page then carries on as before rather than blocking anyone.
	const accountExists = useCallback(
		async (email) => {
			if (!client) return { exists: null };
			const { data, error } = await client.rpc("account_exists", { check_email: email.trim() });
			if (error || typeof data !== "boolean") return { exists: null };
			return { exists: data };
		},
		[client]
	);

	// Off to Google. It comes back to the sign-in page, which then sends the
	// person on to wherever they were heading (see services/pendingAction.js).
	const signInWithGoogle = useCallback(async () => {
		if (!client) return { error: { code: "auth_disabled" } };
		setCallbackError(null);
		const { origin, pathname } = window.location;
		const { error } = await client.auth.signInWithOAuth({
			provider: "google",
			options: {
				redirectTo: `${origin}${pathname}#/account`,
				queryParams: { prompt: "select_account" },
			},
		});
		return { error: error ?? null };
	}, [client]);

	const signOut = useCallback(async () => {
		if (!client) return { error: null };
		const { error } = await client.auth.signOut();
		return { error: error ?? null };
	}, [client]);

	const value = useMemo(
		() => ({
			...state,
			enabled: Boolean(client),
			callbackError,
			sendCode,
			verifyCode,
			accountExists,
			signInWithGoogle,
			signOut,
		}),
		[state, client, callbackError, sendCode, verifyCode, accountExists, signInWithGoogle, signOut]
	);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Google's answer in the address: `?code=…` on success, `?error=…` when the
 * person cancelled or something failed. Supabase puts it before the `#`, so it
 * never touches Ratevo's own `#/` pages.
 */
function readOAuthCallback() {
	if (typeof window === "undefined") return null;
	const params = new URLSearchParams(window.location.search);
	const code = params.get("code");
	if (code) return { code };
	const error = params.get("error");
	if (error) {
		return { error: { code: params.get("error_code") || error, message: params.get("error_description") || error } };
	}
	return null;
}

/** Takes the code or error out of the address bar, keeping the page and its hash. */
function clearOAuthCallback() {
	const url = new URL(window.location.href);
	for (const key of ["code", "error", "error_code", "error_description", "state"]) url.searchParams.delete(key);
	window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
}
