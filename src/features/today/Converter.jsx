import { useMemo } from "react";
import { ArrowsUpDownIcon, InformationCircleIcon } from "@heroicons/react/24/outline";
import CurrencyFlag from "../../components/CurrencyFlag";
import Picker, { currencyOptions } from "../../components/Picker";
import formatRate from "../../services/rateFormatter";
import { formatDate } from "../../services/dateFormat";
import { isHighInflation } from "../../services/highInflation";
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

/** "30 days ago", in the words the list under the converter uses. */
const AGO = { 30: "30 days ago", 90: "90 days ago", 180: "6 months ago", 365: "1 year ago" };

/**
 * How many units to quote the reverse rate for. One naira is a fraction of a
 * US cent, so for a high-inflation currency the line says what 1,000 (or
 * 1,000,000) buys, enough to be worth at least 0.01.
 */
function reverseUnits(code, rate) {
	if (!isHighInflation(code) || !(rate > 0)) return 1;
	let units = 1;
	while (units / rate < 0.01 && units < 1e9) units *= 1000;
	return units;
}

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
	past = null,
	onSelect,
	onSwap,
	className = "",
}) {
	// One option list for both pickers: flag, code and name.
	const options = useMemo(() => currencyOptions(currencies), [currencies]);
	const chip = (tone) =>
		`pressable-soft focus-ring flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-3 ${tone}`;
	const chipValue = (o) => (
		<>
			<CurrencyFlag code={o?.value} className="h-5 w-7" />
			<span className="font-semibold text-slate-900">{o?.value ?? "—"}</span>
		</>
	);

	const convertedFigure = formatConverted(convertedAmount);
	const samePair = fromCurrency === toCurrency;
	const units = reverseUnits(toCurrency, conversionRate);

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
					<Picker
						label="Currency you convert"
						value={fromCurrency}
						onChange={onSelect("from")}
						options={options}
						searchPlaceholder="Search currency…"
						minWidth={300}
						className="shrink-0"
						buttonClassName={chip("bg-slate-100 hover:bg-slate-200/70")}
						renderValue={chipValue}
					/>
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
						<Picker
							label="Currency you get"
							value={toCurrency}
							onChange={onSelect("to")}
							options={options}
							searchPlaceholder="Search currency…"
							minWidth={300}
							className="shrink-0"
							buttonClassName={chip("bg-white hover:bg-slate-50")}
							renderValue={chipValue}
						/>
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
						This is a guide, worked out at the mid-market rate. Your bank or transfer service may give you a
						different rate once it adds its margin or fees.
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
									{groupDigits(units)} {toCurrency} ={" "}
									{conversionRate && !samePair ? formatRate(units / conversionRate) : "—"} {fromCurrency}
								</>
							)}
						</dd>
					</div>
				</dl>

				{past?.rows.length > 0 && (
					<div className="mt-3 border-t border-slate-200 pt-3" data-past-amounts>
						<h3 className="text-[13px] font-semibold text-slate-600">
							What {groupDigits(past.amount)} {fromCurrency} got you before
						</h3>
						<ul className="mt-1.5 space-y-2">
							{past.rows.map((p) => {
								const same = Math.abs(p.diff) < 0.005;
								return (
									<li
										key={p.days}
										data-ago={p.days}
										className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px] leading-snug"
									>
										<span className="text-slate-700">
											{AGO[p.days]} <span className="text-[12px] text-slate-500">{formatDate(p.date)}</span>
										</span>
										<span className="num ml-auto text-right tabular-nums text-slate-900">
											{formatConverted(p.then, toCurrency)}
										</span>
										<span
											className={`num w-full text-right text-[12.5px] tabular-nums ${
												same ? "text-slate-600" : p.diff > 0 ? "text-direction-up" : "text-direction-down"
											}`}
										>
											{same
												? "The same today"
												: `You get ${formatConverted(Math.abs(p.diff))} ${p.diff > 0 ? "more" : "less"} today`}
										</span>
									</li>
								);
							})}
						</ul>
					</div>
				)}
			</LoadingRegion>
		</section>
	);
}
