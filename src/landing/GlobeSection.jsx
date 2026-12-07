import { ArrowsRightLeftIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import CurrencyFlag from "../components/CurrencyFlag";
import { fmtChange } from "../features/rankings/rankingView";
import { fmtRate } from "../services/rateFormat";
import { AsOfTag } from "./fragments";
import { Reveal } from "./motion";
import { currencyNames, findPair, pairKey } from "./snapshot";
import Globe from "./globe/Globe";

/**
 * "Every currency, on one globe": the globe, a keyboard picker that drives the
 * same selection, and a plain list of every stored pair with its rate, which
 * is also what crawlers and screen readers get.
 */

function Picker({ names, selection, dispatch }) {
	const codes = Object.keys(names).sort();
	const select =
		"focus-ring w-full appearance-none rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-8 text-[15px] font-semibold text-slate-900 hover:border-slate-400";
	const field = (label, value, type) => (
		<label className="block min-w-0">
			<span className="mb-1 block text-[13px] font-semibold text-slate-700">{label}</span>
			<span className="relative block">
				<span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
					<CurrencyFlag code={value} className="h-[14px] w-[19px] rounded-[2px]" />
				</span>
				<select className={select} value={value} onChange={(e) => dispatch({ type, code: e.target.value })}>
					{codes.map((c) => (
						<option key={c} value={c}>
							{c} · {names[c]}
						</option>
					))}
				</select>
				<ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
			</span>
		</label>
	);
	return (
		<div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
			{field("From", selection.base, "setBase")}
			<button
				type="button"
				onClick={() => dispatch({ type: "swap" })}
				aria-label={`Swap ${selection.base} and ${selection.quote}`}
				className="pressable focus-ring mb-0.5 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
			>
				<ArrowsRightLeftIcon aria-hidden="true" className="h-4 w-4" />
			</button>
			{field("To", selection.quote, "setQuote")}
		</div>
	);
}

/** The selected pair in one line: its stored rate and 30-day move, or a way to see it in the app. */
function SelectedPair({ snapshot, selection, names }) {
	const stored = findPair(snapshot, selection.base, selection.quote);
	const pct = stored?.analytics.change?.[30];
	return (
		<div className="rounded-2xl border border-slate-200 bg-white p-4" aria-live="polite">
			<p className="flex items-center gap-2 text-[14px] font-semibold text-slate-900">
				<CurrencyFlag code={selection.base} className="h-3.5 w-5 rounded-[2px]" />
				{names[selection.base] ?? selection.base}
				<span aria-hidden="true" className="text-slate-400">→</span>
				<span className="sr-only">to</span>
				<CurrencyFlag code={selection.quote} className="h-3.5 w-5 rounded-[2px]" />
				{names[selection.quote] ?? selection.quote}
			</p>
			{stored ? (
				<p className="mt-2 tabular-nums text-slate-700">
					<span className="text-[24px] font-bold tracking-tight text-slate-900">{fmtRate(stored.analytics.currentRate)}</span>{" "}
					{selection.quote} per {selection.base}
					{Number.isFinite(pct) && (
						<span className={`ml-2 text-[14px] font-semibold ${pct > 0 ? "text-direction-up" : pct < 0 ? "text-direction-down" : "text-slate-500"}`}>
							{fmtChange(pct)} in 30 days
						</span>
					)}
				</p>
			) : (
				<p className="mt-2 text-[14px] text-slate-600">
					Not in today&apos;s stored pairs.{" "}
					<a
						href={`/app/#/pair/${selection.base}-${selection.quote}`}
						className="focus-ring rounded font-semibold text-measured underline underline-offset-4"
					>
						See it in Ratevo
					</a>
				</p>
			)}
		</div>
	);
}

export default function GlobeSection({ snapshot, selection, dispatch }) {
	const names = currencyNames(snapshot);
	return (
		<section id="globe" aria-labelledby="globe-title" className="border-t border-slate-200 bg-white py-20 lg:py-28">
			<div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-14 lg:px-8">
				<div className="min-w-0">
					<Globe snapshot={snapshot} selection={selection} dispatch={dispatch} names={names} />
				</div>
				<Reveal className="min-w-0">
					<h2 id="globe-title" className="text-balance text-[clamp(1.9rem,3.6vw,3rem)] font-bold leading-[1.05] tracking-[-0.03em] text-slate-900">
						Every currency, on one globe
					</h2>
					<p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-slate-600">
						Pick any two of the {Object.keys(names).length} currencies, here or on the globe, and the dashboard
						above follows.
					</p>
					<div className="mt-6 grid gap-4">
						<Picker names={names} selection={selection} dispatch={dispatch} />
						<SelectedPair snapshot={snapshot} selection={selection} names={names} />
					</div>

					<h3 className="mt-8 text-[15px] font-semibold text-slate-900">Stored pairs</h3>
					<div className="mt-1">
						<AsOfTag asOf={snapshot.asOf} />
					</div>
					<ul className="mt-3 grid gap-1 sm:grid-cols-2">
						{snapshot.pairs.map((p) => {
							const key = pairKey(p);
							const active = key === `${selection.base}-${selection.quote}`;
							const pct = p.analytics.change?.[30];
							return (
								<li key={key}>
									<button
										type="button"
										aria-pressed={active}
										onClick={() => dispatch({ type: "select", base: p.base, quote: p.quote })}
										className={`pressable-soft focus-ring flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[14px] ${
											active ? "bg-measured-soft" : "hover:bg-slate-50"
										}`}
									>
										<span className="font-semibold text-slate-900">{`${p.base} to ${p.quote}`}</span>
										<span className="ml-auto tabular-nums text-slate-700">{fmtRate(p.analytics.currentRate)}</span>
										{Number.isFinite(pct) && (
											<span
												className={`w-16 text-right text-[13px] font-semibold tabular-nums ${
													pct > 0 ? "text-direction-up" : pct < 0 ? "text-direction-down" : "text-slate-500"
												}`}
											>
												{fmtChange(pct)}
											</span>
										)}
									</button>
								</li>
							);
						})}
					</ul>
				</Reveal>
			</div>
		</section>
	);
}
