import { useEffect, useState } from "react";
import { BellAlertIcon, BoltIcon, CheckCircleIcon, EnvelopeIcon, SunIcon } from "@heroicons/react/24/outline";
import { useAuth } from "../../auth/useAuth";
import { PLANNED } from "../../config/planned";
import { ROUTES, accountHref, hrefFor } from "../../hooks/useHashRoute";
import { addAlertRequest, fetchAlertRequest, removeAlertRequest } from "../../services/alertRequests";
import { readPendingAction, setPendingAction, takePendingAlerts } from "../../services/pendingAction";
import { supabase } from "../../services/supabaseClient";

/**
 * Alerts, before they exist.
 *
 * Not in the navigation: every tab leads to something that works today. The page
 * stays for old links and the homepage's "Coming next", and offers one thing that
 * does work, being emailed once when alerts launch. Only pressing the button asks
 * for that email. Having an account doesn't.
 */
const ICONS = { rate: BellAlertIcon, unusual: BoltIcon, morning: SunIcon, monday: EnvelopeIcon };

const buttonClass =
	"pressable focus-ring inline-flex min-h-[44px] items-center rounded-xl bg-slate-900 px-5 text-[15px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60";

function LaunchEmail({ client }) {
	const { status, user } = useAuth();
	const userId = user?.id ?? null;
	const [asked, setAsked] = useState(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);

	// Whether they have asked already. Someone who pressed the button signed out
	// comes back here after signing in, and it is recorded for them now.
	useEffect(() => {
		if (status !== "signedIn" || !client) return undefined;
		let active = true;
		(async () => {
			const waiting = readPendingAction()?.alerts ?? false;
			const result = waiting ? await addAlertRequest(client) : await fetchAlertRequest(client);
			if (waiting && !result.error) takePendingAlerts();
			if (!active) return;
			setAsked(result.asked ?? false);
			if (waiting && result.error) setError("You’re signed in, but we couldn’t save that. Try again.");
		})();
		return () => {
			active = false;
		};
	}, [status, userId, client]);

	async function change(action, problem) {
		setBusy(true);
		setError(null);
		const result = await action();
		setBusy(false);
		if (result.error) {
			setError(problem);
			return;
		}
		// Answered here, so nothing from before signing in is still waiting.
		takePendingAlerts();
		setAsked(result.asked);
	}

	if (status === "signedOut") {
		return (
			<div className="mt-6">
				<a
					href={accountHref("create")}
					onClick={() => setPendingAction({ alerts: true, returnTo: hrefFor(ROUTES.alerts) })}
					className={buttonClass}
				>
					Tell me when alerts launch
				</a>
				<p className="mt-2 text-[14.5px] text-slate-600">
					You’ll need a free account, so we know where to send the email.
				</p>
			</div>
		);
	}
	if (status !== "signedIn") return null;

	return (
		<div className="mt-6" aria-busy={asked === null || busy}>
			{/* On the page before it has anything to say, so a screen reader hears the change. */}
			<div role="status">
				{asked ? (
					<p className="flex items-start gap-2 text-[16px] font-medium text-slate-900">
						<CheckCircleIcon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-direction-up" />
						Done. We’ll email you once, when alerts launch.
					</p>
				) : null}
			</div>
			{asked ? (
				<div className="flex flex-wrap items-center gap-x-4 text-[14.5px] text-slate-600">
					<p className="[overflow-wrap:anywhere]">It will go to {user?.email}.</p>
					<button
						type="button"
						disabled={busy}
						onClick={() => change(() => removeAlertRequest(client, userId), "We couldn’t change that. Check your connection and try again.")}
						className="focus-ring min-h-[44px] rounded text-[15px] font-semibold text-measured underline underline-offset-2 disabled:opacity-60"
					>
						Don’t email me
					</button>
				</div>
			) : (
				<button
					type="button"
					disabled={asked === null || busy}
					onClick={() => change(() => addAlertRequest(client), "We couldn’t save that. Check your connection and try again.")}
					className={buttonClass}
				>
					Tell me when alerts launch
				</button>
			)}
			{error ? (
				<p role="alert" className="mt-3 text-[14.5px] text-red-800">
					{error}
				</p>
			) : null}
		</div>
	);
}

export default function AlertsPage({ client = supabase }) {
	return (
		<main className="mx-auto w-full max-w-screen-md pb-10 pt-6">
			<h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900">Alerts are coming</h1>
			<p className="mt-2 max-w-[60ch] text-[16px] leading-relaxed text-slate-600">
				They aren’t ready yet, and we won’t promise a date. We can email you once when they launch.
			</p>
			<LaunchEmail client={client} />
			<ul className="mt-8 grid gap-3 sm:grid-cols-2">
				{PLANNED.map(({ id, title, body }) => {
					const Icon = ICONS[id];
					return (
						<li key={id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
							<div className="flex items-start justify-between gap-3">
								<Icon aria-hidden="true" className="h-6 w-6 text-measured" />
								<span className="rounded-full border border-possible-line bg-possible-soft px-2.5 py-1 text-[12px] font-semibold text-possible">
									Planned
								</span>
							</div>
							<h2 className="mt-3 text-[16px] font-semibold text-slate-900">{title}</h2>
							<p className="mt-1 text-[14.5px] leading-relaxed text-slate-600">{body}</p>
						</li>
					);
				})}
			</ul>
			<p className="mt-6 text-[13px] text-slate-600">
				Ratevo only describes what has already happened. Alerts won’t tell you when to buy or sell.
			</p>
		</main>
	);
}
