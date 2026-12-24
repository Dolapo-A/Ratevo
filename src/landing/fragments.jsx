import CurrencyFlag from "../components/CurrencyFlag";
import { PairRowView } from "../features/today/YourCurrencies";

/**
 * Small pieces the landing page wraps around the app's real components. The
 * figures come from one snapshot: the stored one (src/landing/data/snapshot.json)
 * in the prerendered page, then the newest (latestSnapshot.js) once it loads.
 */

/**
 * The label over every block of stored figures. It names what the figures are
 * (daily mid-market rates) but no date: Dolapo wants no dates on the landing
 * page, because the stored snapshot's date only shows how old it is.
 */
export function RatesTag({ children }) {
	return (
		<p className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[12.5px] text-slate-600">
			<span aria-hidden="true" className="h-2 w-2 rounded-full bg-measured" />
			{children ? <span className="font-semibold text-slate-800">{children}</span> : null}
			{children ? <span aria-hidden="true">·</span> : null}
			<span>Daily mid-market rates</span>
		</p>
	);
}

export function PairName({ base, quote }) {
	return (
		<span className="inline-flex items-center gap-1.5">
			<CurrencyFlag code={base} className="h-3 w-4" />
			{base} to
			<CurrencyFlag code={quote} className="h-3 w-4" />
			{quote}
		</span>
	);
}

/** "Your currencies" rows, the app's own row component with stored data. */
export function SavedPairsPreview({ saved }) {
	return (
		<div className="rounded-[20px] border border-slate-200 bg-white p-3 shadow-raised">
			<div className="flex items-baseline justify-between px-2 pb-2 pt-1">
				<p className="text-[16px] font-semibold tracking-tight text-slate-900">Your currencies</p>
				<span className="text-[12.5px] text-slate-500">Last 30 days</span>
			</div>
			<ul className="grid gap-1">
				{saved.map((p, i) => (
					<PairRowView
						key={`${p.base}-${p.quote}`}
						pair={{ base: p.base, quote: p.quote }}
						analytics={p.analytics}
						history={p.history}
						selected={i === 0}
						hrefPrefix="/app/"
					/>
				))}
			</ul>
			<p className="px-2 pb-1 pt-2 text-[12.5px] text-slate-600">Saved to your account, on every device you sign in on.</p>
		</div>
	);
}
