import { createClient } from "@supabase/supabase-js";

/**
 * The browser's connection to Supabase, used for accounts (and, later, the
 * things an account owns).
 *
 * It uses the project's *publishable* key, which is meant to sit in the
 * browser. It only lets a visitor do what Supabase's own rules allow:
 * signing in, and reading or writing rows that row-level security says are
 * theirs. The service-role key the API uses never comes near the app.
 *
 * Both values come from the environment:
 *
 *   VITE_SUPABASE_URL=https://<project>.supabase.co
 *   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
 *
 * If either is missing the client is `null`. The app then runs exactly as it
 * did before accounts existed, with no sign-in button. That keeps local
 * development, tests and preview builds working without any keys.
 */

const env = import.meta.env || {};

export function makeSupabaseClient(url, key) {
	if (!url || !key) return null;
	return createClient(url, key, {
		auth: {
			// Stay signed in across visits, and swap the short-lived login token
			// for a fresh one before it expires.
			persistSession: true,
			autoRefreshToken: true,
			// Ratevo's pages live in the URL hash (#/pair/USD-NGN), which is also
			// where Supabase's link flow writes its tokens, so the client is told
			// not to read the URL itself. Email sign-in is a typed code; Google's
			// `?code=` is read by AuthProvider.
			detectSessionInUrl: false,
			// Google sign-in comes back with a one-time `?code=` in the address,
			// which AuthProvider swaps for a session. This "PKCE" flow never puts
			// tokens in the URL (where history and logs could keep them), and the
			// code is useless without a secret this browser kept when it left.
			flowType: "pkce",
			storageKey: "ratevo.auth.v1",
		},
	});
}

export const supabase = makeSupabaseClient(
	env.VITE_SUPABASE_URL,
	env.VITE_SUPABASE_PUBLISHABLE_KEY
);

/** True when accounts are configured for this build. */
export const AUTH_ENABLED = supabase !== null;
