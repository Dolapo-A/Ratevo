import { useRef } from "react";
import CurrencyFlag from "../components/CurrencyFlag";
import { PairHero } from "../features/today/PairView";
import PairInsight from "../features/analytics/PairInsight";
import { fmtChange, rankingEnds, viewRows } from "../features/rankings/rankingView";
import { findPair, pairKey } from "./snapshot";
import { datelessInsight } from "./dateless";

/**
 * The hero's "app snapshot": the real app components (pair card, rankings
 * strip, AI summary) inside a window framed like the app, fed by the stored snapshot.
 * Switching pair swaps every part at once from the stored array; nothing is
 * fetched. The first stored pair is what the prerendered HTML shows.
 */

/** Keyboard behaviour for a tablist: arrows, Home and End move and select. */
function onTabKey(event, index, count, select) {
	const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: count - 1 };
	if (!(event.key in keys)) return;
	event.preventDefault();
	const next = (keys[event.key] + count) % count;
	select(next);
	event.currentTarget.parentElement.children[next]?.focus();
}

function PairTabs({ pairs, shownKey, onSelect }) {
	return (
		<div
			role="tablist"
			aria-label="Currency pairs on this page"
			className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
		>
			{pairs.map((p, i) => {
				const key = pairKey(p);
				const active = key === shownKey;
				const pct = p.analytics.change?.[30];
				return (
					<button
						key={key}
						type="button"
						role="tab"
						id={`tab-${key}`}
						aria-selected={active}
						aria-controls="dashboard-panel"
						tabIndex={active ? 0 : -1}
						onClick={() => onSelect(p)}
						onKeyDown={(e) => onTabKey(e, i, pairs.length, (n) => onSelect(pairs[n]))}
						className={`pressable focus-ring flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
							active
								? "border-slate-900 bg-slate-900 text-white"
								: "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
						}`}
					>
						<span aria-hidden="true" className="flex items-center">
							<CurrencyFlag code={p.base} className="h-3 w-4 rounded-[2px]" />
							<CurrencyFlag code={p.quote} className="-ml-1 h-3 w-4 rounded-[2px] ring-1 ring-white" />
						</span>
						{p.base}/{p.quote}
						{Number.isFinite(pct) && (
							<span
								className={`tabular-nums ${
									active ? "text-slate-300" : pct > 0 ? "text-direction-up" : pct < 0 ? "text-direction-down" : "text-slate-500"
								}`}
							>
								{fmtChange(pct)}
							</span>
						)}
					</button>
				);
			})}
		</div>
	);
}

/** Where the quote currency sits in the stored rankings, plus the leaders. */
function RankingsStrip({ rankings, base, quote }) {
	// The app's own ordering and numbering, so a rank here is the rank there.
	const rows = viewRows(rankings?.rows, { order: "strongest" });
	const mine = rows.find((r) => r.code === quote) ?? rows.find((r) => r.code === base);
	const { top, bottom } = rankingEnds(rankings?.rows, { n: 3 });
	const Row = ({ r, strong }) => (
		<li className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${strong ? "bg-measured-soft" : ""}`}>
			<span className="w-8 text-right text-[12px] font-semibold tabular-nums text-slate-500">#{r.rank}</span>
			<CurrencyFlag code={r.code} className="h-3 w-4 rounded-[2px]" />
			<span className="text-[13px] font-semibold text-slate-900">{r.code}</span>
			<span
				className={`ml-auto text-[13px] font-semibold tabular-nums ${
					r.changePct > 0 ? "text-direction-up" : r.changePct < 0 ? "text-direction-down" : "text-slate-500"
				}`}
			>
				{fmtChange(r.changePct)}
			</span>
		</li>
	);
	return (
		<div className="min-w-0">
			<h4 className="text-[15px] font-semibold tracking-tight text-slate-900">Rankings against {rankings.base}</h4>
			<p className="mb-3 text-[13px] text-slate-600">
				Last {rankings.spanDays} days, across {rankings.currencyCount ?? rows.length + 1} currencies.
			</p>
			{mine && rankings.base !== mine.code && (
				<ul className="mb-3">
					<Row r={mine} strong />
				</ul>
			)}
			<p className="px-2 text-[12px] font-semibold text-slate-500">Gained the most</p>
			<ul>{top.map((r) => <Row key={r.code} r={r} />)}</ul>
			<p className="mt-2 px-2 text-[12px] font-semibold text-slate-500">Lost the most</p>
			<ul>{bottom.map((r) => <Row key={r.code} r={r} />)}</ul>
			<a href="/app/#/rankings" className="focus-ring mt-3 inline-block rounded px-2 text-[13px] font-semibold text-measured underline-offset-4 hover:underline">
				See all 161 in the rankings
			</a>
		</div>
	);
}

export default function Dashboard({ snapshot, selection, dispatch, summary }) {
	const shown = snapshot.pairs.find((p) => pairKey(p) === selection.shown) ?? snapshot.pairs[0];
	const key = pairKey(shown);
	const panelRef = useRef(null);
	const { analytics, base, quote } = shown;
	const insight = datelessInsight(summary.insight);
	const missing = !findPair(snapshot, selection.base, selection.quote);

	return (
		<section aria-labelledby="dashboard-title" className="relative">
			<h2 id="dashboard-title" className="sr-only">
				The Ratevo app, showing saved daily rates
			</h2>
			<div className="overflow-hidden rounded-[28px] border border-slate-200 bg-slate-50 shadow-[0_2px_6px_rgba(18,24,40,.05),0_30px_60px_-30px_rgba(18,24,40,.35)]">
				{/* App chrome: it reads as a window onto the app, not a picture of it. */}
				<div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
					<span aria-hidden="true" className="flex gap-1.5">
						<span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
						<span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
						<span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
					</span>
					<a
						href={`/app/#/pair/${key}`}
						className="focus-ring mx-auto min-w-0 max-w-[460px] flex-1 truncate rounded-full bg-slate-100 px-4 py-1 text-center text-[12.5px] text-slate-600 hover:text-slate-900"
					>
						www.ratevo.app/app/#/pair/{key}
					</a>
					<span className="hidden shrink-0 items-center gap-1.5 text-[12.5px] text-slate-600 sm:inline-flex">
						<span aria-hidden="true" className="h-2 w-2 rounded-full bg-direction-up" />
						Daily mid-market rates
					</span>
				</div>

				<div className="p-3 sm:p-5">
					<PairTabs pairs={snapshot.pairs} shownKey={key} onSelect={(p) => dispatch({ type: "select", base: p.base, quote: p.quote })} />
					{missing && (
						<p className="mt-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-700" role="status">
							{selection.base} to {selection.quote} isn’t one of the pairs on this page.{" "}
							<a
								href={`/app/#/pair/${selection.base}-${selection.quote}`}
								className="focus-ring rounded font-semibold text-measured underline underline-offset-4"
							>
								See it in Ratevo
							</a>
						</p>
					)}

					<div
						id="dashboard-panel"
						role="tabpanel"
						aria-labelledby={`tab-${key}`}
						ref={panelRef}
						key={key}
						className="lp-swap mt-3 grid gap-4"
					>
						<PairHero analytics={analytics} base={base} quote={quote} rateHeading="h3" showDates={false}>
							<RankingsStrip rankings={snapshot.rankings} base={base} quote={quote} />
						</PairHero>
						{summary.isLoading || insight?.insight?.summary ? (
							<PairInsight response={insight} isLoading={summary.isLoading} />
						) : null}
					</div>
				</div>
			</div>
		</section>
	);
}
