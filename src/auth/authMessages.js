/**
 * Turns Supabase Auth errors into a sentence a visitor can act on.
 *
 * Supabase errors carry a machine `code` (and an HTTP `status`). The raw
 * `message` is written for developers ("Token has expired or is invalid"), so
 * it is never shown as-is.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Light check before asking Supabase: it catches typos, Supabase has the final say. */
export function isPlausibleEmail(value) {
	return EMAIL.test(String(value || "").trim());
}

/**
 * How many digits the emailed code has. Supabase's default is 6; a project can
 * set 6 to 10 under Authentication → Providers → Email, and this must match.
 */
const envLength = Number((import.meta.env || {}).VITE_SUPABASE_OTP_LENGTH);
export const CODE_LENGTH = Number.isInteger(envLength) && envLength >= 6 && envLength <= 10 ? envLength : 6;

/**
 * The code in the email is 6 digits by default; Supabase lets a project set
 * 6 to 10, so anything in that range is accepted rather than tying the page to
 * one dashboard setting.
 */
export function cleanCode(value) {
	return String(value || "").replace(/\D/g, "").slice(0, 10);
}

export function isCompleteCode(value) {
	return /^\d{6,10}$/.test(cleanCode(value));
}

/**
 * Signing in with an email Supabase doesn't know. With `shouldCreateUser:
 * false` it answers "Signups not allowed for otp" (code otp_disabled); the
 * message is what tells it apart from email codes being switched off.
 */
export function isNoAccountError(error) {
	if (!error) return false;
	if (error.code === "user_not_found") return true;
	return error.code === "otp_disabled" && /signups? not allowed/i.test(error.message || "");
}

/** A first name: trimmed, at least one letter, at most 50 characters. */
export function cleanFirstName(value) {
	return String(value || "").replace(/\s+/g, " ").trim().slice(0, 50);
}

/**
 * The name to greet someone by: the first name they typed when creating an
 * account, else the one their Google profile gives.
 */
export function firstNameOf(user) {
	const meta = user?.user_metadata || {};
	const raw = meta.first_name || meta.given_name || String(meta.full_name || meta.name || "").split(/\s+/)[0];
	return cleanFirstName(raw);
}

/** Coming back from Google without signing in. */
export function googleErrorMessage(error) {
	if (!error) return null;
	if (/access_denied|cancel/i.test(`${error.code} ${error.message}`)) {
		return "Google sign-in was cancelled. You can try again, or use your email instead.";
	}
	return "Google sign-in didn’t work this time. Please try again, or use your email instead.";
}

export function authErrorMessage(error, step) {
	if (!error) return null;
	const code = error.code || "";
	const status = error.status;

	if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || status === 429) {
		return step === "code"
			? "Too many tries in a short time. Wait a minute, then try again."
			: "We've sent a few codes already. Wait a minute before asking for another.";
	}
	if (code === "otp_expired" || code === "invalid_credentials" || /expired|invalid/i.test(error.message || "")) {
		return "That code didn't work. It may have a typo or have expired. Check the latest email, or send a new code.";
	}
	if (code === "email_address_invalid" || code === "validation_failed") {
		return "That email address doesn't look right. Check it and try again.";
	}
	if (code === "signup_disabled" || code === "otp_disabled" || code === "email_provider_disabled") {
		return "New accounts can't be created right now. Please try again later.";
	}
	if (error.name === "AuthRetryableFetchError" || status === 0 || /fetch|network/i.test(error.message || "")) {
		return "Couldn't reach the sign-in service. Check your connection and try again.";
	}
	return "Something went wrong signing you in. Please try again.";
}
