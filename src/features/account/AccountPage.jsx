import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { ArrowLeftIcon, EnvelopeIcon } from "@heroicons/react/24/outline";
import { useAuth } from "../../auth/useAuth";
import {
	CODE_LENGTH,
	authErrorMessage,
	cleanCode,
	cleanFirstName,
	firstNameOf,
	googleErrorMessage,
	isNoAccountError,
	isPlausibleEmail,
} from "../../auth/authMessages";
import CodeBoxes from "./CodeBoxes";
import { ROUTES, accountHref, hrefFor } from "../../hooks/useHashRoute";
import { clearPendingAction, readPendingAction, takeReturnTo } from "../../services/pendingAction";

/**
 * Sign in, or the signed-in account, at #/account.
 *
 * No passwords. The visitor types an email, Supabase emails a one-time code,
 * and typing that code back signs them in. The first sign-in creates the
 * account, so signing up and signing in are the same two steps.
 */

/** Supabase lets the same address ask for a new code once a minute. */
const RESEND_SECONDS = 60;

const inputClass =
	"focus-ring mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[16px] text-slate-900 placeholder:text-slate-500";
const primaryClass =
	"pressable focus-ring w-full rounded-xl bg-slate-900 px-4 py-3 text-[15.5px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60";
const linkButtonClass = "focus-ring rounded text-[14.5px] font-medium text-measured underline-offset-2 hover:underline disabled:text-slate-500 disabled:no-underline";

function Shell({ title, intro, children, back = null, aside = null }) {
	const card = children ? (
		<div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">{children}</div>
	) : null;
	if (!aside) {
		return (
			<main className="mx-auto w-full max-w-[440px] pb-10 pt-8">
				<h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900">{title}</h1>
				{intro ? <p className="mt-2 text-[16px] leading-relaxed text-slate-600">{intro}</p> : null}
				{card}
			</main>
		);
	}
	// Desktop: the form on the left, the globe on the right. Below lg the
	// globe isn't rendered at all, so phones get the form first.
	return (
		<main className="mx-auto grid w-full max-w-[1200px] items-center gap-10 pb-10 pt-8 lg:min-h-[calc(100vh-9rem)] lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-16 lg:pt-4">
			<div className="mx-auto w-full max-w-[440px]">
				{back}
				<h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900">{title}</h1>
				{intro ? <p className="mt-2 text-[16px] leading-relaxed text-slate-600">{intro}</p> : null}
				{card}
			</div>
			{aside}
		</main>
	);
}

/** The globe panel, desktop only; its code and map load only when shown. */
const AuthGlobe = lazy(() => import("./AuthGlobe"));

function GlobePanel() {
	const wide = useMediaQuery("(min-width: 1024px)");
	if (!wide) return null;
	return (
		<div className="relative hidden overflow-hidden rounded-[28px] border border-slate-200 bg-gradient-to-b from-white to-measured-soft/60 px-8 py-10 lg:block">
			<p className="text-center text-[13px] font-semibold uppercase tracking-[0.08em] text-slate-500">Rates for 161 currencies, updated daily</p>
			<div className="mt-6">
				<Suspense fallback={<div className="mx-auto aspect-square w-full max-w-[520px]" />}>
					<AuthGlobe />
				</Suspense>
			</div>
		</div>
	);
}

function ErrorNote({ id, children }) {
	if (!children) return null;
	return (
		<p id={id} role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[14.5px] text-red-800">
			{children}
		</p>
	);
}

function useCountdown(seconds) {
	const [left, setLeft] = useState(0);
	useEffect(() => {
		if (left <= 0) return undefined;
		const t = setTimeout(() => setLeft((n) => n - 1), 1000);
		return () => clearTimeout(t);
	}, [left]);
	return [left, () => setLeft(seconds)];
}

/** Google's "G", in its own colours, as Google's sign-in button guidance asks. */
function GoogleMark() {
	return (
		<svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 shrink-0">
			<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
			<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
			<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
			<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
		</svg>
	);
}

/**
 * "Continue with Google". For Google, signing in and creating an account are
 * the same: a new Google user gets an account on the way back.
 */
function GoogleButton() {
	const { signInWithGoogle, callbackError } = useAuth();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);

	async function go() {
		setBusy(true);
		setError(null);
		const { error: err } = await signInWithGoogle();
		// On success the browser is already on its way to Google.
		if (err) {
			setBusy(false);
			setError(googleErrorMessage(err));
		}
	}

	const shown = error || googleErrorMessage(callbackError);
	return (
		<div>
			<button
				type="button"
				onClick={go}
				disabled={busy}
				className="pressable focus-ring flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-[15.5px] font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
			>
				<GoogleMark />
				{busy ? "Opening Google…" : "Continue with Google"}
			</button>
			<ErrorNote id="account-google-error">{shown}</ErrorNote>
			<div className="my-5 flex items-center gap-3 text-[13px] text-slate-500" aria-hidden="true">
				<span className="h-px flex-1 bg-slate-200" />
				or use your email
				<span className="h-px flex-1 bg-slate-200" />
			</div>
		</div>
	);
}

function EmailStep({ mode, email, setEmail, firstName, setFirstName, onSent }) {
	const { sendCode, accountExists } = useAuth();
	const creating = mode === "create";
	const [hasAccount, setHasAccount] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);
	const [noAccount, setNoAccount] = useState(false);
	const [nameError, setNameError] = useState(null);

	// Each page starts without the other page's notes.
	useEffect(() => {
		setHasAccount(false);
		setNoAccount(false);
		setError(null);
	}, [mode]);

	async function submit(e) {
		e.preventDefault();
		setNoAccount(false);
		const name = cleanFirstName(firstName);
		if (creating && !/\p{L}/u.test(name)) {
			setNameError("Enter your first name.");
			return;
		}
		setNameError(null);
		if (!isPlausibleEmail(email)) {
			setError("Enter your full email address, like name@example.com.");
			return;
		}
		setBusy(true);
		setError(null);
		setHasAccount(false);
		// Creating an account with an email that already has one: point them to
		// Sign in instead of quietly signing them in.
		if (creating) {
			const { exists } = await accountExists(email);
			if (exists) {
				setBusy(false);
				setHasAccount(true);
				return;
			}
		}
		const { error: err } = await sendCode(email, { create: creating, firstName: name });
		setBusy(false);
		if (!err) onSent();
		else if (!creating && isNoAccountError(err)) setNoAccount(true);
		else setError(authErrorMessage(err, "email"));
	}

	return (
		<form onSubmit={submit} noValidate>
			{creating ? (
				<>
					<label htmlFor="account-first-name" className="text-[14.5px] font-medium text-slate-700">
						First name
					</label>
					<input
						id="account-first-name"
						type="text"
						autoComplete="given-name"
						autoCapitalize="words"
						autoFocus
						maxLength={50}
						value={firstName}
						onChange={(e) => setFirstName(e.target.value)}
						aria-invalid={nameError ? "true" : undefined}
						aria-describedby={nameError ? "account-first-name-error" : undefined}
						className={inputClass}
					/>
					<ErrorNote id="account-first-name-error">{nameError}</ErrorNote>
				</>
			) : null}
			<label htmlFor="account-email" className={`${creating ? "mt-4 block " : ""}text-[14.5px] font-medium text-slate-700`}>
				Email
			</label>
			<input
				id="account-email"
				type="email"
				inputMode="email"
				autoComplete="email"
				autoFocus={!creating}
				value={email}
				onChange={(e) => {
					setEmail(e.target.value);
					setNoAccount(false);
					setHasAccount(false);
				}}
				placeholder="name@example.com"
				aria-invalid={error ? "true" : undefined}
				aria-describedby={error ? "account-email-error" : noAccount ? "account-no-account" : hasAccount ? "account-has-account" : undefined}
				className={inputClass}
			/>
			<ErrorNote id="account-email-error">{error}</ErrorNote>
			{hasAccount ? (
				<div id="account-has-account" role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[14.5px] text-amber-900">
					There’s already a Ratevo account for <strong className="font-semibold [overflow-wrap:anywhere]">{email.trim()}</strong>.{" "}
					<a href={accountHref("signin")} className="focus-ring rounded font-semibold underline underline-offset-2">
						Sign in instead
					</a>
					.
				</div>
			) : null}
			{noAccount ? (
				<div id="account-no-account" role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[14.5px] text-amber-900">
					We couldn’t find an account for <strong className="font-semibold [overflow-wrap:anywhere]">{email.trim()}</strong>.{" "}
					<a href={accountHref("create")} className="focus-ring rounded font-semibold underline underline-offset-2">
						Create an account
					</a>{" "}
					with it, or check the spelling.
				</div>
			) : null}
			<button type="submit" disabled={busy} className={`${primaryClass} mt-4`}>
				{busy ? "Sending…" : "Email me a code"}
			</button>
			<p className="mt-4 text-[14.5px] text-slate-600">
				{creating ? "Already have an account? " : "New to Ratevo? "}
				<a href={accountHref(creating ? "signin" : "create")} className={linkButtonClass}>
					{creating ? "Sign in" : "Create an account"}
				</a>
			</p>
		</form>
	);
}

function CodeStep({ email, firstName, creating, onChangeEmail }) {
	const { sendCode, verifyCode } = useAuth();
	const [code, setCode] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);
	const [notice, setNotice] = useState(null);
	const [resendIn, startResendTimer] = useCountdown(RESEND_SECONDS);
	const inputRef = useRef(null);

	// The timer starts when the first code is sent (the step that led here).
	useEffect(() => {
		startResendTimer();
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	async function check(value) {
		if (busy) return;
		if (value.length !== CODE_LENGTH) {
			setError(`Enter all ${CODE_LENGTH} digits from the email.`);
			inputRef.current?.focus();
			return;
		}
		setBusy(true);
		setError(null);
		setNotice(null);
		const { error: err } = await verifyCode(email, value, { firstName: cleanFirstName(firstName) });
		setBusy(false);
		// On success the provider flips to signed in and this page shows the account.
		if (err) {
			// Empty the boxes so the next attempt, typed or pasted, starts clean
			// and signs in as soon as it's complete.
			setCode("");
			setError(authErrorMessage(err, "code"));
			inputRef.current?.focus();
		}
	}

	function submit(e) {
		e.preventDefault();
		check(code);
	}

	// Typing or pasting the last digit signs in straight away, so there's no
	// need to reach for the button. Only on the change that fills the boxes,
	// so a wrong code isn't sent again and again.
	function onCodeChange(next) {
		const clean = cleanCode(next).slice(0, CODE_LENGTH);
		setCode(clean);
		if (error) setError(null);
		if (clean.length === CODE_LENGTH && code.length < CODE_LENGTH) check(clean);
	}

	async function resend() {
		setError(null);
		setNotice(null);
		const { error: err } = await sendCode(email, { create: creating, firstName: cleanFirstName(firstName) });
		if (err) setError(authErrorMessage(err, "email"));
		else {
			setCode("");
			setNotice("We've sent a new code. Use the latest email.");
			startResendTimer();
		}
	}

	return (
		<form onSubmit={submit} noValidate>
			<div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 text-[14.5px] text-slate-700">
				<EnvelopeIcon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-measured" />
				<p>
					We sent a code to <strong className="font-semibold text-slate-900 [overflow-wrap:anywhere]">{email}</strong>. It can take a
					minute to arrive, so check your spam folder too.
				</p>
			</div>
			<label htmlFor="account-code" className="mt-4 block text-[14.5px] font-medium text-slate-700">
				Code
			</label>
			<CodeBoxes
				id="account-code"
				ref={inputRef}
				length={CODE_LENGTH}
				autoFocus
				value={code}
				onChange={onCodeChange}
				invalid={Boolean(error)}
				describedBy={error ? "account-code-error" : undefined}
			/>
			<ErrorNote id="account-code-error">{error}</ErrorNote>
			{notice ? (
				<p role="status" className="mt-3 text-[14.5px] text-slate-600">
					{notice}
				</p>
			) : null}
			<button type="submit" disabled={busy} className={`${primaryClass} mt-4`}>
				{busy ? "Checking…" : "Sign in"}
			</button>
			<div className="mt-4 flex flex-wrap items-center justify-between gap-2">
				<button type="button" onClick={resend} disabled={resendIn > 0} className={linkButtonClass}>
					{resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
				</button>
				<button type="button" onClick={onChangeEmail} className={linkButtonClass}>
					Use a different email
				</button>
			</div>
		</form>
	);
}

function SignedIn({ user }) {
	const { signOut } = useAuth();
	const firstName = firstNameOf(user);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);

	async function out() {
		setBusy(true);
		const { error: err } = await signOut();
		setBusy(false);
		if (err) setError("Couldn't sign you out. Check your connection and try again.");
	}

	return (
		<Shell title={firstName ? `Hi, ${firstName}` : "Your account"}>
			<p className="text-[14.5px] text-slate-500">Signed in as</p>
			<p className="mt-0.5 break-all text-[17px] font-semibold text-slate-900">{user.email}</p>
			<p className="mt-4 text-[14.5px] leading-relaxed text-slate-600">
				Your saved pairs are kept in this account, so they’re there on any device you sign in on.
			</p>
			<ErrorNote>{error}</ErrorNote>
			<div className="mt-5 flex flex-wrap gap-3">
				<a href={hrefFor(ROUTES.home)} className="pressable focus-ring rounded-xl bg-slate-900 px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-slate-800">
					Back to Today
				</a>
				<button
					type="button"
					onClick={out}
					disabled={busy}
					className="pressable focus-ring rounded-xl border border-slate-300 px-4 py-2.5 text-[15px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
				>
					{busy ? "Signing out…" : "Sign out"}
				</button>
			</div>
		</Shell>
	);
}

const INTRO = {
	signin: { title: "Sign in to Ratevo", email: "Enter your email and we’ll send you a code. No password needed." },
	create: {
		title: "Create your Ratevo account",
		email: "Save the pairs you check often and find them on any device. No password needed.",
	},
};

const CODE_INTRO = "Enter your email and we’ll send you a code. No password needed.";

/**
 * What the page says. When something is waiting on the sign-in, it names it, so
 * the visitor can see this is a step on the way. Opened from the header there is
 * nothing waiting, and it says the general thing.
 */
function wordsFor(mode, pending) {
	const start = mode === "create" ? "Create an account" : "Sign in";
	if (pending?.pair) {
		const name = `${pending.pair.base} → ${pending.pair.quote}`;
		return { title: `${start} to save ${name}`, email: CODE_INTRO, back: name };
	}
	if (pending?.alerts) {
		return {
			title: `${start} to hear when alerts launch`,
			email: `We’ll email you once, when they launch. ${CODE_INTRO}`,
			back: "Alerts",
		};
	}
	return { ...INTRO[mode], back: null };
}

function BackLink({ href, children }) {
	return (
		<a
			href={href}
			// Going back means not saving after all.
			onClick={clearPendingAction}
			className="focus-ring -ml-1 mb-2 inline-flex min-h-[44px] items-center gap-1.5 rounded px-1 text-[15px] font-medium text-measured underline-offset-2 hover:underline"
		>
			<ArrowLeftIcon aria-hidden="true" className="h-4 w-4" />
			{children}
		</a>
	);
}

export default function AccountPage({ view = "signin" }) {
	const { status, user } = useAuth();
	const mode = view === "create" ? "create" : "signin";
	const [email, setEmail] = useState("");
	const [firstName, setFirstName] = useState("");
	const [step, setStep] = useState("email");

	// Switching between Sign in and Create account starts at the email step,
	// keeping whatever email was already typed.
	useEffect(() => {
		setStep("email");
	}, [mode]);

	// Signed in after being sent here to save a pair (or for alerts): go back
	// to where they were. The pair itself is saved by useSavedPairs.
	useEffect(() => {
		if (status !== "signedIn") return;
		const back = takeReturnTo();
		if (back) window.location.hash = back;
	}, [status]);

	if (status === "disabled") {
		return (
			<Shell title="Accounts" intro="Signing in isn’t switched on yet. Everything else works without an account." />
		);
	}
	if (status === "loading") {
		return (
			<main className="mx-auto w-full max-w-[440px] pb-10 pt-8" aria-busy="true">
				<p className="text-[15px] text-slate-500">Checking whether you’re signed in…</p>
			</main>
		);
	}
	if (status === "signedIn" && user) return <SignedIn user={user} />;

	const pending = readPendingAction();
	const words = wordsFor(mode, pending);
	return (
		<Shell
			title={words.title}
			intro={step === "email" ? words.email : "Enter the code from the email."}
			back={words.back && pending.returnTo ? <BackLink href={pending.returnTo}>Back to {words.back}</BackLink> : null}
			aside={<GlobePanel />}
		>
			{step === "email" ? <GoogleButton /> : null}
			{step === "email" ? (
				<EmailStep
					mode={mode}
					email={email}
					setEmail={setEmail}
					firstName={firstName}
					setFirstName={setFirstName}
					onSent={() => setStep("code")}
				/>
			) : (
				<CodeStep
					email={email.trim()}
					firstName={mode === "create" ? firstName : ""}
					creating={mode === "create"}
					onChangeEmail={() => setStep("email")}
				/>
			)}
		</Shell>
	);
}
