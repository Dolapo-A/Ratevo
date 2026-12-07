import { useRef, useState } from "react";
import { ArrowsUpDownIcon, ChevronDownIcon, InformationCircleIcon } from "@heroicons/react/24/outline";
import CurrencyFlag from "../../components/CurrencyFlag";
import CurrencyModal from "../../components/CurrencyModal";
import formatRate from "../../services/rateFormatter";
import { formatDate } from "../../services/dateFormat";
import { groupDigits, sanitizeAmountInput, formatConverted, figureSizeClass } from "../../services/amountFormat";
import { AmountSkeleton, CurrencyChipSkeleton, InlineValueSkeleton, LoadingRegion } from "../../components/Skeleton";

/**
 * The converter, in its own card (backlog item 6).
 *
 * It used to live inside the rate card, which put it beside the analysis on a
 * wide screen and far down the page on a phone. As its own card the page can
 * place it where conversion is easiest to reach: a sticky right-hand column on
 * a wide desktop, and directly under the rate everywhere else.
 *
 * The "indicative" note sits right under the result rather than at the foot of
 * the card, because that is the moment a reader decides what the figure means.
 */
export default function Converter({
	amount,
	onAmountChange,
	fromCurrency,
	toCurrency,
	currencies,
	conversionRate,
	convertedAmount,
	isConverting,
	isPickingTarget,
	monthAgo,
	onSelect,
	onSwap,
	className = "",
}) {
	const [isFromModalOpen, setIsFromModalOpen] = useState(false);
	const [isToModalOpen, setIsToModalOpen] = useState(false);
	// The dialogs hand focus back to these on close. Capturing whatever happened
	// to be focused instead would record <body> for every mouse user.
	const fromTriggerRef = useRef(null);
	const toTriggerRef = useRef(null);

	const convertedFigure = formatConverted(convertedAmount);
	const samePair = fromCurrency === toCurrency;

	return (
		<section
			id="converter"
			aria-labelledby="converter-title"
			className={`converter scroll-mt-20 rounded-[20px] border border-slate-200 bg-white p-4 shadow-raised sm:p-5 ${className}`}
		>
			<LoadingRegion isLoading={isConverting} label="Conversion" className="min-w-0">
				<div className="flex items-baseline justify-between gap-3">
					<h2 id="converter-title" className="text-[17px] font-bold tracking-tight text-slate-900">
						Convert
					</h2>
					<span className="text-[12px] text-slate-500">Mid-market rate</span>
				</div>

				<label htmlFor="convert-amount" className="mt-3 block text-[13px] font-semibold text-slate-600">
					You convert
				</label>
				<div className="converter-field figure-fit mt-1.5 flex items-center justify-between gap-3 rounded-[14px] border border-slate-300 bg-white px-2.5 py-2 transition-colors focus-within:border-measured hover:border-slate-400">
					<button
						type="button"
						ref={fromTriggerRef}
						aria-label={`Select base currency, currently ${fromCurrency}`}
						className="pressable-soft focus-ring flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-slate-100 px-3 hover:bg-slate-200/70"
						onClick={() => setIsFromModalOpen(true)}
					>
						<CurrencyFlag code={fromCurrency} className="h-5 w-7" />
						<span className="font-semibold text-slate-900">{fromCurrency}</span>
						<ChevronDownIcon aria-hidden="true" className="h-4 w-4 text-slate-500" />
					</button>
					<input
						id="convert-amount"
						type="text"
						inputMode="decimal"
						autoComplete="off"
						value={groupDigits(amount)}
						onChange={(e) => onAmountChange(sanitizeAmountInput(e.target.value))}
						className={`figure-fit__value num min-w-0 flex-1 bg-transparent text-right font-semibold tabular-nums text-slate-900 focus:outline-none ${figureSizeClass(groupDigits(amount))}`}
						placeholder="0.00"
					/>
				</div>

				<div className="relative z-[1] -my-2.5 flex justify-center">
					<button
						type="button"
						onClick={onSwap}
						disabled={!toCurrency}
						aria-label={`Swap currencies: ${fromCurrency} and ${toCurrency || "none selected"}`}
						title="Swap currencies"
						className="pressable focus-ring group grid h-10 w-10 place-items-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-card hover:border-measured-line hover:text-measured disabled:cursor-not-allowed disabled:opacity-50"
					>
						<ArrowsUpDownIcon aria-hidden="true" className="h-5 w-5 transition-transform duration-300 group-hover:rotate-180" />
					</button>
				</div>

				<span className="block text-[13px] font-semibold text-slate-600" id="convert-result-label">
					You get
				</span>
				<div className="converter-field figure-fit mt-1.5 flex items-center justify-between gap-3 rounded-[14px] border border-measured-line bg-measured-soft/60 px-2.5 py-2">
					{isPickingTarget ? (
						<CurrencyChipSkeleton />
					) : (
						<button
							type="button"
							ref={toTriggerRef}
							aria-label={`Select target currency, currently ${toCurrency}`}
							className="pressable-soft focus-ring flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-white px-3 hover:bg-slate-50"
							onClick={() => setIsToModalOpen(true)}
						>
							<CurrencyFlag code={toCurrency} className="h-5 w-7" />
							<span className="font-semibold text-slate-900">{toCurrency}</span>
							<ChevronDownIcon aria-hidden="true" className="h-4 w-4 text-slate-500" />
						</button>
					)}
					<output
						aria-labelledby="convert-result-label"
						aria-live="polite"
						className="figure-fit__value num min-w-0 flex-1 text-right font-bold tabular-nums text-slate-900"
					>
						{isConverting ? (
							<span className="inline-block align-middle">
								<AmountSkeleton />
							</span>
						) : (
							<>
								<span className={figureSizeClass(convertedFigure)} title={convertedFigure ?? undefined}>
									{convertedFigure ?? "—"}
								</span>
								<span className="figure-fit__unit ml-1.5 text-sm font-semibold text-slate-500">{toCurrency}</span>
							</>
						)}
					</output>
				</div>

				{/* Right under the figure: what kind of number it is. */}
				<p className="mt-2.5 flex items-start gap-1.5 text-[12.5px] leading-snug text-slate-600" data-indicative>
					<InformationCircleIcon aria-hidden="true" className="mt-px h-4 w-4 shrink-0 text-slate-500" />
					<span>
						Indicative, at the mid-market rate. Your bank or transfer provider may offer a different rate
						after fees or margins.
					</span>
				</p>

				<dl className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-[13.5px]">
					<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
						<dt className="text-slate-600">The other way</dt>
						<dd className="num tabular-nums text-slate-900">
							{isConverting ? (
								<InlineValueSkeleton widthClass="w-28" />
							) : (
								<>
									1 {toCurrency} = {conversionRate && !samePair ? formatRate(1 / conversionRate) : "—"} {fromCurrency}
								</>
							)}
						</dd>
					</div>
					{monthAgo ? (
						<div data-month-ago className="num text-[13px] leading-snug tabular-nums text-slate-700">
							On {formatDate(monthAgo.date)}, {groupDigits(amount)} {fromCurrency} got{" "}
							{formatConverted(monthAgo.then, toCurrency)}, so you get{" "}
							<b className={monthAgo.diff >= 0 ? "text-direction-up" : "text-direction-down"}>
								{formatConverted(Math.abs(monthAgo.diff), toCurrency)} {monthAgo.diff >= 0 ? "more" : "less"}
							</b>{" "}
							today.
						</div>
					) : null}
				</dl>

				<CurrencyModal
					isOpen={isFromModalOpen}
					onClose={() => setIsFromModalOpen(false)}
					onSelect={onSelect("from")}
					currencies={currencies}
					selectedCurrency={fromCurrency}
					returnFocusTo={fromTriggerRef}
				/>
				<CurrencyModal
					isOpen={isToModalOpen}
					onClose={() => setIsToModalOpen(false)}
					onSelect={onSelect("to")}
					currencies={currencies}
					selectedCurrency={toCurrency}
					returnFocusTo={toTriggerRef}
				/>
			</LoadingRegion>
		</section>
	);
}
