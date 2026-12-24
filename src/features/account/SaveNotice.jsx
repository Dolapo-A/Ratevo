import { useEffect } from "react";
import { CheckCircleIcon, ExclamationTriangleIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { MAX_PAIRS } from "../../services/savedPairs";

/**
 * What happened to the pair a guest pressed Save on, once they have signed in.
 *
 * The good news goes away after 5 seconds. A problem stays until it is dismissed
 * or tried again. Neither moves keyboard focus: the text sits in a status region
 * that is on the page from the start, so a screen reader reads it when it changes.
 */
const SHOWN_MS = 5000;

const NOTICES = {
	saved: { ok: true, text: (p) => `${p} saved` },
	already: { ok: true, text: (p) => `${p} is already in your currencies` },
	failed: { ok: false, retry: true, text: (p) => `You’re signed in, but we couldn’t save ${p}.` },
	full: { ok: false, text: (p) => `You already have ${MAX_PAIRS} saved pairs, so ${p} wasn’t added. Remove one to make room.` },
};

export default function SaveNotice({ notice, onRetry, onDismiss }) {
	const kind = notice ? NOTICES[notice.kind] : null;
	const fades = Boolean(kind?.ok);

	useEffect(() => {
		if (!fades) return undefined;
		const t = setTimeout(onDismiss, SHOWN_MS);
		return () => clearTimeout(t);
	}, [notice, fades, onDismiss]);

	const Icon = kind?.ok ? CheckCircleIcon : ExclamationTriangleIcon;
	return (
		<div className="pointer-events-none fixed inset-x-4 top-4 z-50 flex justify-center">
			<div
				className={
					kind
						? "pointer-events-auto flex max-w-[480px] items-center gap-3 rounded-2xl border border-slate-200 bg-white py-2 pl-4 pr-2 text-[15px] text-slate-900 shadow-raised"
						: "sr-only"
				}
			>
				{kind ? <Icon aria-hidden="true" className={`h-5 w-5 shrink-0 ${kind.ok ? "text-direction-up" : "text-amber-700"}`} /> : null}
				<p role="status" className="min-w-0 py-1.5">
					{kind ? kind.text(`${notice.pair.base} → ${notice.pair.quote}`) : ""}
				</p>
				{kind?.retry ? (
					<button
						type="button"
						onClick={onRetry}
						className="pressable focus-ring min-h-[44px] shrink-0 rounded-xl px-3 font-semibold text-measured hover:bg-measured-soft"
					>
						Try again
					</button>
				) : null}
				{kind ? (
					<button
						type="button"
						onClick={onDismiss}
						aria-label="Dismiss"
						className="pressable focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
					>
						<XMarkIcon aria-hidden="true" className="h-5 w-5" />
					</button>
				) : null}
			</div>
		</div>
	);
}
