import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowsUpDownIcon, InformationCircleIcon } from "@heroicons/react/24/outline";
import CurrencyFlag from "../../components/CurrencyFlag";
import Picker, { currencyOptions } from "../../components/Picker";
import { fmtRate } from "../../services/rateFormat";
import { formatDate } from "../../services/dateFormat";
import { isHighInflation } from "../../services/highInflation";
import { groupDigits, formatConverted, figureSizeClass } from "../../services/amountFormat";
import { AMOUNT_MESSAGES, readAmount } from "../../services/readAmount";
import { useSettled } from "../../hooks/useAfter";
import { AmountSkeleton, CurrencyChipSkeleton, InlineValueSkeleton, LoadingRegion, SkeletonBlock } from "../../components/Skeleton";

/**
 * The converter, in its own card (backlog item 6).
 *
 * It used to live inside the rate card, which put it beside the analysis on a
 * wide screen and far down the page on a phone. As its own card the page can
 * place it where conversion is easiest to reach: a sticky right-hand column on
 * a wide desktop, under the rate on a tablet, and first on a phone, where the
 * amount and its result have to share the screen with the keyboard.
 *
 * The result changes on every key, but it is only read out once typing pauses:
 * the visible figure is silent and a hidden status line repeats it.
 *
 * The field holds exactly what was typed; services/readAmount.js works out what it
 * means. Thousands commas are only put in once the reader leaves the field and are
 * taken out when they come back, because a comma left behind by a deleted digit
 * would change the reading (1,500 to 1,50). The line above the result repeats the
 * amount as it was read, so a wrong guess can be seen.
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

/**
 * Keeps the result above a phone's on-screen keyboard. Opening the keyboard shrinks
 * the visible part of the page, and the browser only scrolls to the field being
 * typed in, which can leave the result underneath. So when that part changes size
 * while the amount has focus, scroll by just enough to show the result too.
 */
function useResultAboveKeyboard(amountRef, resultRef) {
	useEffect(() => {
		const view = window.visualViewport;
		if (!view) return undefined;
		const show = () => {
			if (document.activeElement !== amountRef.current || !resultRef.current) return;
			const hidden = resultRef.current.getBoundingClientRect().bottom + 12 - (view.offsetTop + view.height);
			if (hidden > 0) window.scrollBy(0, hidden);
		};
		view.addEventListener("resize", show);
		return () => view.removeEventListener("resize", show);
	}, [amountRef, resultRef]);
}

export default function Converter({
	amount,
	onAmountChange,
	// Told which message was shown, to count them. Never given the amount.
	onAmountProblem,
	fromCurrency,
	toCurrency,
	currencies,
	conversionRate,
	convertedAmount,
	isConverting,
	isPickingTarget,
	past = null,
	isLoadingPast = false,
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
	const amountRef = useRef(null);
	const resultRef = useRef(null);
	useResultAboveKeyboard(amountRef, resultRef);
	const [isEditing, setIsEditing] = useState(false);
	const read = readAmount(amount);
	const readText = groupDigits(read.text);
	const shownAmount = isEditing || !readText ? amount : readText;
	// A message waits until typing has paused.
	const settledAmount = useSettled(amount, 500);
	const problem = settledAmount === amount ? read.problem : null;
	const message = problem ? AMOUNT_MESSAGES[problem] : null;
	useEffect(() => {
		if (problem) onAmountProblem?.(problem);
	}, [problem]); // eslint-disable-line react-hooks/exhaustive-deps
	const samePair = fromCurrency === toCurrency;
	const units = reverseUnits(toCurrency, conversionRate);
	const spoken = useSettled(
		!isConverting && convertedFigure ? `${readText} ${fromCurrency} is ${convertedFigure} ${toCurrency}` : "",
		500
	);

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
				<div
					className={`converter-field figure-fit mt-1.5 flex items-center justify-between gap-3 rounded-[14px] border bg-white px-2.5 py-2 transition-colors ${
						message
							? "border-direction-down"
							: "border-slate-300 focus-within:border-measured hover:border-slate-400"
					}`}
				>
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
						ref={amountRef}
						type="text"
						inputMode="decimal"
						autoComplete="off"
						value={shownAmount}
						onFocus={() => setIsEditing(true)}
						onChange={(e) => onAmountChange(e.target.value)}
						onBlur={() => {
							setIsEditing(false);
							// From here on the field holds the amount as it was read.
							if (read.text && read.text !== amount) onAmountChange(read.text);
						}}
						aria-invalid={message ? "true" : undefined}
						aria-describedby={message ? "convert-amount-message" : undefined}
						className={`figure-fit__value num min-w-0 flex-1 bg-transparent text-right font-semibold tabular-nums text-slate-900 focus:outline-none ${figureSizeClass(shownAmount)}`}
						placeholder="0.00"
					/>
				</div>
				<div aria-live="polite">
					{message && (
						<p id="convert-amount-message" className="mt-1.5 text-[13px] font-medium leading-snug text-direction-down">
							{message}
						</p>
					)}
				</div>

				<div className="relative z-[1] -my-2.5 flex justify-center">
					<button
						type="button"
						onClick={onSwap}
						disabled={!toCurrency}
						aria-label={`Swap currencies: ${fromCurrency} and ${toCurrency || "none selected"}`}
						title="Swap currencies"
						className="pressable focus-ring group grid h-11 w-11 place-items-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-card hover:border-measured-line hover:text-measured disabled:cursor-not-allowed disabled:opacity-50"
					>
						<ArrowsUpDownIcon aria-hidden="true" className="h-5 w-5 transition-transform duration-300 group-hover:rotate-180" />
					</button>
				</div>

				<div className="flex items-baseline justify-between gap-3">
					<span className="shrink-0 text-[13px] font-semibold text-slate-600" id="convert-result-label">
						You get
					</span>
					{readText && (
						<span className="num min-w-0 text-right text-[13px] tabular-nums text-slate-600 [overflow-wrap:anywhere]" data-amount-read>
							{readText} {fromCurrency} =
						</span>
					)}
				</div>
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
						ref={resultRef}
						aria-labelledby="convert-result-label"
						aria-live="off"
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
								<span className="figure-fit__unit ml-1.5 text-sm font-semibold text-slate-600">{toCurrency}</span>
							</>
						)}
					</output>
				</div>
				<p role="status" className="sr-only" data-spoken-result>
					{spoken}
				</p>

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
									{conversionRate && !samePair ? fmtRate(units / conversionRate) : "—"} {fromCurrency}
								</>
							)}
						</dd>
					</div>
				</dl>

				{/* The usual four windows, so the card is already its final height. */}
				{isLoadingPast && (
					<div aria-hidden="true" className="mt-3 border-t border-slate-200 pt-3" data-past-skeleton>
						<SkeletonBlock className="h-5 w-3/5" />
						<div className="mt-1.5 space-y-2">
							{[0, 1, 2, 3].map((i) => (
								<SkeletonBlock key={i} className="h-[35px] w-full" />
							))}
						</div>
					</div>
				)}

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
