import { ArrowPathIcon } from "@heroicons/react/24/outline";
import CurrencyFlag from "../../components/CurrencyFlag";
import Picker, { currencyOptions } from "../../components/Picker";

/**
 * What the pair page says when it can't show the pair: a code Ratevo doesn't know,
 * or rates that wouldn't load. Kept apart from "not enough history", which is only
 * ever said once the history has been read.
 */

export function TryAgain({ onRetry }) {
	return (
		<button
			type="button"
			onClick={onRetry}
			className="pressable focus-ring mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-measured px-5 text-[15px] font-semibold text-white hover:bg-measured-deep"
		>
			<ArrowPathIcon aria-hidden="true" className="h-4 w-4" />
			Try again
		</button>
	);
}

/** One section that wouldn't load, while the rest of the page works. */
export function SectionFailed({ title, onRetry, className = "" }) {
	return (
		<div role="status" className={`flex flex-col items-center justify-center px-6 py-10 text-center ${className}`} data-section-failed>
			<p className="text-[15px] font-semibold text-slate-900">{title}</p>
			<p className="mt-1 text-[14px] text-slate-600">Check your connection and try again.</p>
			<TryAgain onRetry={onRetry} />
		</div>
	);
}

/** The whole page: nothing at all could be loaded for this pair. */
export function RatesFailed({ onRetry }) {
	return (
		<section
			role="alert"
			aria-labelledby="rates-failed-title"
			className="mx-auto mt-3 w-full max-w-[1600px] rounded-[20px] border border-slate-200 bg-white px-6 py-14 text-center shadow-raised lg:mt-4"
			data-page-state="failed"
		>
			<h1 id="rates-failed-title" className="text-[24px] font-bold tracking-tight text-slate-900">
				We couldn’t load the rates
			</h1>
			<p className="mt-2 text-[16px] text-slate-600">Check your connection and try again.</p>
			<TryAgain onRetry={onRetry} />
		</section>
	);
}

/** Older rates are on screen because the newest wouldn't load. */
export function OlderRatesNotice({ date, onRetry }) {
	return (
		<div
			role="status"
			className="mx-auto mt-3 flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-possible-line bg-possible-soft px-4 py-2 text-[14px] text-possible"
			data-page-state="older"
		>
			<p>
				We couldn’t get the newest rates.{date ? ` These are from ${date}.` : ""}
			</p>
			<button
				type="button"
				onClick={onRetry}
				className="pressable focus-ring min-h-[44px] rounded font-semibold underline underline-offset-4"
			>
				Try again
			</button>
		</div>
	);
}

/**
 * A code in the address isn't a currency Ratevo has. Names only the wrong ones and
 * keeps a right one selected, so fixing the address takes one choice.
 *
 * @param {string[]} codes the codes that weren't recognised
 */
export function UnknownPair({ base, quote, codes, currencies, onPick }) {
	const options = currencyOptions(currencies);
	// The other side's currency is left out: a pair needs two different ones.
	const field = (label, code, side, other) => (
		<Picker
			label={label}
			showLabel
			labelClassName="mb-1 block text-left text-[13px] font-semibold text-slate-600"
			value={codes.includes(code) ? "" : code}
			onChange={(picked) => onPick(side, picked)}
			options={options.filter((o) => o.value !== other)}
			searchPlaceholder="Search currency…"
			minWidth={280}
			buttonClassName="pressable-soft focus-ring flex min-h-[48px] w-full items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-left text-[15px] font-semibold text-slate-900 hover:border-slate-400"
			renderValue={(o) =>
				o ? (
					<>
						<CurrencyFlag code={o.value} className="h-4 w-6" />
						{o.value}
						<span className="truncate font-normal text-slate-500">{o.sub}</span>
					</>
				) : (
					<span className="font-normal text-slate-500">Choose a currency</span>
				)
			}
		/>
	);
	return (
		<main
			className="mx-auto mt-3 w-full max-w-[1600px] rounded-[20px] border border-slate-200 bg-white px-5 py-14 text-center shadow-raised lg:mt-4"
			data-page-state="unknown"
		>
			<h1 className="text-balance text-[24px] font-bold tracking-tight text-slate-900">
				We don’t recognise {codes.join(" or ")}
			</h1>
			<p className="mt-2 text-[16px] text-slate-600">Check the codes in the address, or choose two currencies here.</p>
			<div className="mx-auto mt-6 grid max-w-[560px] gap-4 sm:grid-cols-2">
				{field("From", base, "base", quote)}
				{field("To", quote, "quote", base)}
			</div>
		</main>
	);
}
