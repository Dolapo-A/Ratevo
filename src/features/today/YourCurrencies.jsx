import { useEffect, useRef } from "react";
import { PlusIcon, XMarkIcon } from "@heroicons/react/24/outline";
import CurrencyFlag from "../../components/CurrencyFlag";
import { useAnalytics } from "../../hooks/useAnalytics";
import { useConversionHistory } from "../../hooks/useConversionHistory";
import { accountHref, pairHref } from "../../hooks/useHashRoute";
import { fmtRate } from "../../services/rateFormat";
import { pctSign, signedPct } from "../../services/percentFormat";
import { clearPendingAction } from "../../services/pendingAction";
import { pairKey } from "../../services/savedPairs";

/**
 * "Your currencies": the pairs this visitor keeps, each with today's rate, the
 * 30-day change, a sparkline of that month and the Ratevo Trend Score.
 *
 * A column beside the pair on desktop; a row of cards to swipe through above it
 * on a phone. Each row is a link to the pair, so it can be opened in a new tab
 * and the back button returns to the previous pair.
 */

const WINDOW = 30;

function sparkPath(points, width = 100, height = 32, pad = 3) {
	const values = points.map((p) => p.value).filter(Number.isFinite);
	if (values.length < 2) return null;
	const min = Math.min(...values);
	const span = Math.max(...values) - min || 1;
	return values
		.map((v, i) => {
			const x = (i * width) / (values.length - 1);
			const y = pad + (1 - (v - min) / span) * (height - 2 * pad);
			return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
		})
		.join(" ");
}

function PairRow({ pair, selected, onRemove }) {
	// Always in the saved direction: USD → NGN and NGN → USD are different pairs,
	// with different changes and scores.
	const { analytics, isLoading, queryError, isHistoryUnavailable } = useAnalytics(pair.base, pair.quote, WINDOW);
	const { history } = useConversionHistory(pair.base, pair.quote, WINDOW);
	return (
		<PairRowView
			pair={pair}
			analytics={analytics}
			history={history}
			isLoading={isLoading}
			failed={Boolean(queryError) && !isHistoryUnavailable}
			selected={selected}
			onRemove={onRemove}
		/>
	);
}

/**
 * One saved pair, drawn from data it is handed. PairRow above fetches that data
 * live; the landing page passes a stored snapshot. Without `onRemove` there is
 * no remove button. `hrefPrefix` points the link at the app from another page
 * (the landing page passes "/app/").
 */
export function PairRowView({ pair, analytics, history, isLoading = false, failed = false, selected = false, onRemove, hrefPrefix = "" }) {
	const { base, quote } = pair;

	const change = analytics?.change?.[WINDOW] ?? analytics?.changePct ?? null;
	const direction = { 1: "up", "-1": "down", 0: "flat" }[pctSign(change)];
	const path = sparkPath(history?.data || []);
	const rate = analytics?.currentRate;
	const score = analytics?.score;

	// On a phone the list scrolls sideways, so bring the open pair into view.
	const itemRef = useRef(null);
	useEffect(() => {
		const el = itemRef.current;
		if (!selected || !el || typeof window.matchMedia !== "function") return;
		if (!window.matchMedia("(max-width: 1023px)").matches) return;
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		// Scroll the strip sideways only. scrollIntoView would also scroll the
		// page down to the strip, which sits below the chart on a phone.
		const strip = el.parentElement;
		if (strip?.scrollTo) {
			const offset = el.getBoundingClientRect().left - strip.getBoundingClientRect().left;
			const left = strip.scrollLeft + offset - (strip.clientWidth - el.offsetWidth) / 2;
			strip.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
		}
	}, [selected]);

	const label = `${base} to ${quote}${Number.isFinite(rate) ? `, 1 ${base} = ${fmtRate(rate)} ${quote}` : ""}${
		Number.isFinite(change) ? `, ${signedPct(change)} in 30 days` : ""
	}${Number.isFinite(score) ? `, Ratevo Trend Score ${score}` : ""}`;

	return (
		<li ref={itemRef} className="group relative min-w-[232px] snap-start lg:min-w-0">
			<a
				href={`${hrefPrefix}${pairHref(base, quote)}`}
				aria-current={selected ? "true" : undefined}
				aria-label={label}
				className={`pressable-soft focus-ring grid grid-cols-[auto_minmax(0,1fr)_64px] items-center gap-x-3 gap-y-1 rounded-2xl border px-3 py-3 transition-[background-color,border-color,transform] duration-200 lg:grid-cols-[auto_minmax(0,1fr)_40px_auto] lg:gap-x-2.5 lg:px-2.5 lg:hover:translate-x-0.5 ${
					selected
						? "border-measured-line bg-measured-soft"
						: "border-slate-200 bg-white hover:border-slate-300 lg:border-transparent lg:bg-transparent lg:hover:bg-slate-50"
				}`}
			>
				<span aria-hidden="true" className="flex items-center">
					<CurrencyFlag code={base} className="h-[22px] w-[30px] rounded-[5px] object-cover ring-2 ring-white" />
					<CurrencyFlag code={quote} className="-ml-2.5 h-[22px] w-[30px] rounded-[5px] object-cover ring-2 ring-white" />
				</span>
				<span aria-hidden="true" className="flex min-w-0 flex-col">
					<span className="whitespace-nowrap text-[15px] font-semibold text-slate-900">
						{base} → {quote}
					</span>
					<span className="num truncate text-[13px] tabular-nums text-slate-600">
						{isLoading ? (
							<span className="inline-block h-3 w-20 animate-pulse rounded bg-slate-200 align-middle" />
						) : Number.isFinite(rate) ? (
							fmtRate(rate)
						) : failed ? (
							"Couldn’t load"
						) : (
							"No rate yet"
						)}
					</span>
				</span>
				<span aria-hidden="true" className="col-start-3 row-span-1 hidden h-8 lg:block">
					{path ? (
						<svg width="40" height="32" viewBox="0 0 100 32" preserveAspectRatio="none" className="overflow-visible">
							<path
								d={path}
								fill="none"
								strokeWidth="1.75"
								vectorEffect="non-scaling-stroke"
								strokeLinecap="round"
								strokeLinejoin="round"
								className={
									direction === "down"
										? "stroke-direction-down"
										: direction === "up"
											? "stroke-direction-up"
											: "stroke-slate-400"
								}
							/>
						</svg>
					) : null}
				</span>
				<span aria-hidden="true" className="flex flex-col items-end leading-tight">
					<span
						className={`num text-[14px] font-semibold tabular-nums ${
							direction === "down" ? "text-direction-down" : direction === "up" ? "text-direction-up" : "text-slate-500"
						}`}
					>
						{isLoading ? "" : signedPct(change)}
					</span>
					{Number.isFinite(score) ? (
						<span className="num mt-0.5 whitespace-nowrap text-[12px] tabular-nums text-slate-600">score {score}</span>
					) : null}
				</span>
			</a>
			{onRemove && (
			<button
				type="button"
				onClick={() => onRemove(pair)}
				aria-label={`Remove ${base} to ${quote} from your currencies`}
				className="pressable focus-ring absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 opacity-100 shadow-card hover:text-slate-900 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
			>
				<XMarkIcon aria-hidden="true" className="h-3.5 w-3.5" />
			</button>
			)}
		</li>
	);
}

/** The line under the list: where the pairs are kept. */
const KEPT = {
	device: "Saved on this device only. No account needed.",
	account: "Saved to your account, on every device you sign in on.",
	guest: null,
};

/**
 * `mode` comes from useSavedPairs: "account" (signed in), "guest" (accounts
 * on, signed out: saving asks them to sign in) or "device" (no accounts).
 *
 * `save` is the save button's state: "on", "disabled" while the pair loads, or
 * "hidden" when there is no pair worth keeping (unknown, or wouldn't load).
 */
export default function YourCurrencies({
	pairs,
	current,
	isCurrentSaved,
	onSave,
	onRemove,
	mode = "device",
	isLoading = false,
	localCount = 0,
	save = "on",
}) {
	const currentKey = current ? pairKey(current) : null;
	const canSave = save !== "hidden" && current && current.base && current.quote && current.base !== current.quote && !isCurrentSaved;

	return (
		<section
			aria-labelledby="your-currencies-title"
			className="min-w-0 lg:flex lg:max-h-[calc(100vh-2rem)] lg:flex-col lg:rounded-[20px] lg:border lg:border-slate-200 lg:bg-white lg:p-3 lg:shadow-raised"
		>
			<div className="flex items-baseline justify-between px-1 pb-2 lg:px-2 lg:pt-1">
				<h2 id="your-currencies-title" className="text-[16px] font-semibold tracking-tight text-slate-900">
					Your currencies
				</h2>
				<span className="text-[12.5px] text-slate-500">Last 30 days</span>
			</div>

			{pairs.length > 0 ? (
				<ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 pt-1.5 [scrollbar-width:none] lg:mx-0 lg:min-h-0 lg:flex-col lg:gap-1 lg:overflow-y-auto lg:overflow-x-visible lg:px-1.5 lg:pb-1.5 lg:pt-1.5 lg:[scrollbar-width:thin] [&::-webkit-scrollbar]:hidden">
					{pairs.map((pair) => (
						<PairRow key={pairKey(pair)} pair={pair} selected={pairKey(pair) === currentKey} onRemove={onRemove} />
					))}
				</ul>
			) : isLoading ? (
				<p className="px-1 text-[14px] text-slate-500 lg:px-2" aria-busy="true">
					Loading your pairs…
				</p>
			) : mode === "guest" ? (
				<p className="px-1 text-[14px] leading-relaxed text-slate-600 lg:px-2">
					{localCount > 0
						? `You have ${localCount} ${localCount === 1 ? "pair" : "pairs"} saved on this device. Sign in to keep ${localCount === 1 ? "it" : "them"} in your account.`
						: "Sign in to save the pairs you check often. They’ll be here every time you come back, on any device."}
				</p>
			) : (
				<p className="px-1 text-[14px] leading-relaxed text-slate-600 lg:px-2">
					Save the pairs you check often and they’ll be here every time you come back, along with what’s changed.
				</p>
			)}

			{canSave && !isLoading ? (
				<button
					type="button"
					onClick={() => onSave(current)}
					disabled={save === "disabled"}
					className="pressable focus-ring mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-dashed border-slate-300 px-4 text-[14px] font-semibold text-slate-700 hover:border-measured-line hover:bg-measured-soft hover:text-measured-deep disabled:cursor-not-allowed disabled:opacity-50"
				>
					<PlusIcon aria-hidden="true" className="h-4 w-4" />
					Save {current.base} → {current.quote}
				</button>
			) : null}
			{mode === "guest" ? (
				<p className="mt-2 px-1 text-[12.5px] leading-snug text-slate-500 lg:px-2">
					Saving asks you to{" "}
					<a href={accountHref("signin")} onClick={clearPendingAction} className="focus-ring rounded font-medium text-measured underline-offset-2 hover:underline">
						sign in
					</a>{" "}
					or create a free account.
				</p>
			) : KEPT[mode] ? (
				<p className="mt-2 hidden px-2 text-[12.5px] leading-snug text-slate-500 lg:block">{KEPT[mode]}</p>
			) : null}
		</section>
	);
}
