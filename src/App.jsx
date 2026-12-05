import { Analytics } from "@vercel/analytics/react";
import { useState, useEffect, useRef } from "react";
import { useFetchCurrencies } from "./hooks/useFetchCurrencies";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ChevronDownIcon, ArrowsUpDownIcon } from "@heroicons/react/24/outline";
import CurrencyFlag from "./components/CurrencyFlag";
import CurrencyModal from "./components/CurrencyModal";
import { Toaster, toast } from "react-hot-toast";
import { useUserLocation } from "./hooks/useUserLocation";
import { useQuote } from "./hooks/useQuote";
import { useConversionHistory } from "./hooks/useConversionHistory";
import ConversionChart from "./components/ConversionChart";
import AnalyticsPanel from "./features/analytics/AnalyticsPanel";
import IntelligenceCard from "./features/analytics/IntelligenceCard";
import PairInsight from "./features/analytics/PairInsight";
import CurrencyRankings from "./features/rankings/CurrencyRankings";
import PillNav from "./components/PillNav";
import { ROUTES, useHashRoute } from "./hooks/useHashRoute";
import { FEATURES } from "./config/features";
import formatRate from "./services/rateFormatter";
import { formatDate } from "./services/dateFormat";
import {
	groupDigits,
	sanitizeAmountInput,
	formatConverted,
	figureSizeClass,
} from "./services/amountFormat";
import { DEFAULT_PERIOD, getPeriod } from "./config/periods";
import { useAnalytics } from "./hooks/useAnalytics";
import { useInsight } from "./hooks/useInsight";
import { pickTargetCurrency, selectCurrency } from "./services/currencyPair";
import { anomaliesInView } from "./services/plainLanguage";
import ErrorBoundary from "./components/ErrorBoundary";
import {
	AmountSkeleton,
	CurrencyChipSkeleton,
	InlineValueSkeleton,
	IntelligenceCardSkeleton,
	LoadingRegion,
} from "./components/Skeleton";

function App() {
	const {
		currencies,
		queryError,
		isLoading: isLoadingCurrencies,
	} = useFetchCurrencies();
	const { locationData, isLoadingLocation } = useUserLocation();

	// Starts at 100 so the converter shows a real figure on arrival rather than an
	// empty dash.
	const [amount, setAmount] = useState("100");
	const [fromCurrency, setFromCurrency] = useState("USD");
	const [toCurrency, setToCurrency] = useState("");
	const [convertedAmount, setConvertedAmount] = useState(null);
	const [isFromModalOpen, setIsFromModalOpen] = useState(false);
	const [isToModalOpen, setIsToModalOpen] = useState(false);
	// The dialogs hand focus back to these on close. Capturing whatever happened
	// to be focused instead would record <body> for every mouse user, and
	// "restore focus to <body>" is the same as losing the user's place.
	const fromTriggerRef = useRef(null);
	const toTriggerRef = useRef(null);
	const [hasSetInitialCurrency, setHasSetInitialCurrency] = useState(false);
	const route = useHashRoute();
	const pages = [
		{ route: ROUTES.home, label: "Converter" },
		...(FEATURES.STRENGTH ? [{ route: ROUTES.rankings, label: "Currency rankings" }] : []),
	];
	const onRankings = FEATURES.STRENGTH && route === ROUTES.rankings;
	// One period, driving both the chart and the analytics. Selecting 3M on the
	// chart now gives 3M analytics without a second click.
	const [period, setPeriod] = useState(DEFAULT_PERIOD.historyDays);
	const analyticsPeriod = getPeriod(period).analyticsDays;

	// The period filter shows each window's own change under its label. The
	// engine returns `change` for every window on every request, so one fetch
	// serves all six options. React Query shares the cache entry with
	// AnalyticsPanel — same key, so this adds no request.
	// One analytics request for the page. The period filter and the intelligence
	// card both read from it, and the panel below receives it rather than asking
	// again — so there is one source for the figures on screen.
	const { analytics, isLoadingAnalytics } = useAnalytics(
		fromCurrency,
		toCurrency,
		analyticsPeriod
	);

	// The AI pair summary, for the same pair and window as the analytics above,
	// so the words always describe the figures on screen. Behind its own flag.
	const insight = useInsight(
		fromCurrency,
		toCurrency,
		analyticsPeriod,
		FEATURES.INSIGHT_PANEL
	);

	const {
		history,
		queryError: historyError,
		isLoading: isLoadingHistory,
	} = useConversionHistory(fromCurrency, toCurrency, period);

	const {
		quote,
		queryError: quoteError,
		isLoading: isLoadingQuote,
	} = useQuote(fromCurrency, toCurrency);

	// The input is held as raw digits and grouped for display, so grouping commas
	// never re-enter the value on the next keystroke.
	const amountNumber = Number(amount) || 0;

	// Derived once and reused by the figure, its title, and its type scale, so the
	// three can never disagree about what is on screen.
	const convertedFigure = formatConverted(convertedAmount);

	useEffect(() => {
		if (!amount || amountNumber <= 0 || fromCurrency === toCurrency) {
			setConvertedAmount(amount ? amountNumber : null);
			return;
		}

		if (!toCurrency || !quote) {
			setConvertedAmount(null);
			return;
		}

		setConvertedAmount(amountNumber * quote.rate);
	}, [amount, amountNumber, fromCurrency, toCurrency, quote]);

	useEffect(() => {
		if (
			hasSetInitialCurrency ||
			isLoadingLocation ||
			isLoadingCurrencies ||
			!currencies
		) {
			return;
		}

		// A currency pair needs two *different* currencies. The detected currency
		// is only usable if we support it and it is not the base already on
		// screen — otherwise a visitor in the US, or anyone whose location could
		// not be resolved, was left looking at USD → USD.
		const { currency, unsupportedDetected } = pickTargetCurrency({
			detected: locationData?.currency,
			currencies,
			fromCurrency,
		});
		setToCurrency(currency);

		if (unsupportedDetected) {
			console.warn(`Detected currency ${unsupportedDetected} is not supported`);
			toast.error(
				`We don't have rates for ${unsupportedDetected} yet, so we're showing ${currency}. You can pick another currency any time.`
			);
		}

		setHasSetInitialCurrency(true);
	}, [
		locationData,
		currencies,
		isLoadingLocation,
		isLoadingCurrencies,
		hasSetInitialCurrency,
		fromCurrency,
	]);

	const conversionRate = quote?.rate ?? null;

	// What the converter is still waiting on. Kept separate from the analytics and
	// history states because those have their own regions — a slow chart must not
	// hold up the amount the user is typing.
	const isConvertingRate =
		isLoadingQuote || isLoadingCurrencies || isLoadingLocation;
	const quoteAsOf = quote?.base?.asOf ?? null;

	// Picking the currency already on the other side swaps the pair rather than
	// leaving both pickers on the same currency, which has no rate to show.
	const handleSelectCurrency = (side) => (picked) => {
		const next = selectCurrency(
			{ from: fromCurrency, to: toCurrency },
			side,
			picked
		);
		setFromCurrency(next.from);
		setToCurrency(next.to);
	};

	const handleSwapCurrencies = () => {
		if (!toCurrency) return;
		setFromCurrency(toCurrency);
		setToCurrency(fromCurrency);
	};


	return (
		<>
			
			{import.meta.env.DEV ? <ReactQueryDevtools initialIsOpen={false} /> : null}
			<Toaster
				position="top-center"
				gutter={12}
				containerStyle={{ margin: "8px" }}
				toastOptions={{
					success: {
						duration: 3000,
					},
					error: {
						duration: 5000,
					},
					style: {
						fontSize: "16px",
						maxWidth: "500px",
						padding: "16px 24px",
						backgroundColor: "white",
						color: "black",
					},
				}}
			/>

			<div className="flex flex-col min-h-screen bg-slate-50 px-4 lg:px-6">
				<Analytics />
				{queryError ? (
					<div className="mb-4 rounded-xl border border-red-200 bg-red-50 py-3 text-red-800">
						Couldn&apos;t load the list of currencies. Check your connection and refresh the page.
					</div>
				) : null}

				{quoteError ? (
					<div className="mb-4 rounded-xl border border-red-200 bg-red-50 py-3 text-red-800">
						Couldn&apos;t get today&apos;s {fromCurrency} to {toCurrency} rate. Check your connection and refresh the page.
					</div>
				) : null}

				{/* A floating pill rather than a full-width bar: it holds the logo and
				    one segment per page, stays reachable while scrolling, and scrolls
				    sideways on a phone once more pages are added. */}
				<PillNav pages={pages} route={onRankings ? ROUTES.rankings : ROUTES.home} />

				{onRankings ? (
					<main className="w-full max-w-screen-xl m-auto mt-4">
						<ErrorBoundary label="The currency rankings could not be displayed.">
							<CurrencyRankings currencies={currencies} />
						</ErrorBoundary>
					</main>
				) : (
				<>

				{/* The page says what Ratevo is before it asks for anything.
				    The converter is how people arrive, but a converter is the one
				    thing every competitor does too — so the differentiator is stated
				    up front rather than left below the fold to be found. */}
				<header className="px-4 lg:px-6 mt-4 mb-10 max-w-screen-lg m-auto">
					<h1 className="text-[22px] font-semibold leading-tight tracking-tight text-center text-slate-900 sm:text-2xl">
						Know where today&apos;s rate stands.
					</h1>
					<p className="mt-1.5 text-[13.5px] leading-relaxed text-center text-slate-500">
						Convert between 161 currencies and see how today&apos;s rate compares with
						recent weeks: its highs and lows, which way it&apos;s heading, and how much it
						usually moves. Rates update once a day.
					</p>
				</header>

				
				<div className="max-w-screen-xl m-auto">
					{/* The intelligence card sits above the converter deliberately: it is
				    the reason to stay, and putting it first makes the first screen the
				    pitch and the tool at once. */}
				{FEATURES.INTELLIGENCE && (
					<div className="mb-4">
						<LoadingRegion
							isLoading={isLoadingAnalytics && !analytics}
							label="Rate intelligence"
						>
							{analytics ? (
								<IntelligenceCard
									analytics={analytics}
									baseCurrency={fromCurrency}
									quoteCurrency={toCurrency}
								/>
							) : (
								<IntelligenceCardSkeleton />
							)}
						</LoadingRegion>
					</div>
				)}
				{/* `min-w-0` on the children, not just on this grid.
						    Without it the chart column refused to shrink below its content
						    width, and the converter column — which has an amount input that
						    sizes to its content — took the rest. On a 390px phone the chart
						    cell collapsed to 159px, which is what pushed the period filter's
						    last option off the right edge. A grid item defaults to
						    `min-width: auto`, so it must be told it may shrink. */}
					<div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-4 ">
						{/* The AI summary lives in this grid so one element can sit in two
						    places. From `lg` up it comes first and spans both columns, right
						    under the rate card. Below `lg` the grid is one column and `order`
						    puts it after the converter, so on a phone the converter stays on
						    the first screen and the summary is the first thing below it. */}
						{FEATURES.INSIGHT_PANEL && (
							<div className="order-2 min-w-0 lg:order-first lg:col-span-2">
								<ErrorBoundary label="The AI summary could not be displayed.">
									<PairInsight
										response={insight.response}
										isLoading={insight.isLoading}
										error={insight.error}
									/>
								</ErrorBoundary>
							</div>
						)}
						<LoadingRegion
							isLoading={isConvertingRate}
							label="Conversion"
							className="order-1 min-w-0 p-4 flex-grow rounded-2xl border border-slate-200 bg-white shadow-card"
						>
						<div className="min-w-0 max-w-lg mx-auto">
							{/* Title */}
							<h2 className="text-lg font-semibold mb-2 tracking-tight">
								Convert
							</h2>
							<p className="text-gray-500 text-[13px] mb-4">
								Enter an amount and choose your currencies
							</p>

							{/* Amount Input Section */}
							<div className="mb-4">
								<label className="block text-gray-600 mb-2">You convert</label>
								<div className="p-4 rounded-2xl bg-white border border-gray-200 flex justify-between items-center gap-3 figure-fit">
									<div className="flex items-center gap-2">
										<button
											type="button"
										ref={fromTriggerRef}
											aria-label={`Select base currency, currently ${fromCurrency}`}
											className="pressable-soft flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-full hover:bg-slate-100 active:bg-slate-200"
											onClick={() => setIsFromModalOpen(true)}
										>
										{/* CurrencyFlag rather than an inline <img>: `toCurrency` starts as an
										    empty string, so `currencyFlag[""]` was undefined and this used to
										    request `/flags/undefined.png`. The old fallback pointed at
										    `/flags/default-flag.png`, which is not in public/flags — so a miss
										    became one 404 and then another, with no image either way. */}
										<CurrencyFlag code={fromCurrency} className="w-7 h-5" />
											<span>{fromCurrency}</span>
											<ChevronDownIcon className="w-4 h-4 text-gray-400" />
										</button>
									</div>
									<input
										type="text"
										inputMode="decimal"
										aria-label="Amount to convert"
										value={groupDigits(amount)}
										onChange={(e) => setAmount(sanitizeAmountInput(e.target.value))}
										className={`figure-fit__value focus-ring min-w-0 flex-1 bg-transparent text-right focus:outline-none ${figureSizeClass(groupDigits(amount))}`}
										placeholder="0.00"
									/>
								</div>
							</div>

							{/* Swap Button */}
							<div className="flex justify-center -my-2 relative">
								<button
									type="button"
									onClick={handleSwapCurrencies}
									disabled={!toCurrency}
									aria-label={`Swap currencies: ${fromCurrency} and ${toCurrency || "none selected"}`}
									className="pressable bg-white border border-gray-200 rounded-full p-2 hover:bg-gray-50 active:bg-gray-100"
								>
									<ArrowsUpDownIcon className="w-5 h-5 text-gray-400" />
								</button>
							</div>

							{/* Amount to Receive */}
							<div className="mb-6">
								<label className="block text-gray-600 mb-2">
									You get <span className="text-[12px] text-gray-400">(at the mid-market rate)</span>
								</label>
								<div className="p-4 rounded-2xl bg-white border border-gray-200 flex justify-between items-center gap-3 figure-fit">
									{isLoadingLocation || isLoadingCurrencies || isLoadingQuote ? (
										<CurrencyChipSkeleton />
									) : (
										<button
											type="button"
											ref={toTriggerRef}
											aria-label={`Select target currency, currently ${toCurrency}`}
											className="pressable-soft flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-full hover:bg-slate-100 active:bg-slate-200"
											onClick={() => setIsToModalOpen(true)}
										>
										<CurrencyFlag code={toCurrency} className="w-7 h-5" />
											<span>{toCurrency}</span>
											<ChevronDownIcon className="w-4 h-4 text-gray-400" />
										</button>
									)}
									<span className="figure-fit__value min-w-0 flex-1 text-right font-bold text-slate-900">
										{isConvertingRate ? (
											<span className="inline-block align-middle">
												<AmountSkeleton />
											</span>
										) : (
											<>
												<span
													className={figureSizeClass(convertedFigure)}
													title={convertedFigure ?? undefined}
												>
													{convertedFigure ?? "—"}
												</span>
												<span className="figure-fit__unit ml-1.5 text-lg font-semibold text-gray-400">
													{toCurrency}
												</span>
											</>
										)}
									</span>
								</div>
							</div>

							{/* Conversion Details */}
							<div className="bg-gray-50 rounded-2xl p-4 mb-6 space-y-2">
								<div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
									<span className="text-gray-600">Mid-market rate</span>
									{isConvertingRate ? (
										<InlineValueSkeleton widthClass="w-28" />
									) : (
										<span className="num tabular-nums">
											{1} {fromCurrency} ={" "}
											{conversionRate ? formatRate(conversionRate) : "—"}{" "}
											{toCurrency}
										</span>
									)}
								</div>
								{conversionRate && fromCurrency !== toCurrency ? (
									<p className="num text-[12px] tabular-nums text-gray-500">
										1 {toCurrency} = {formatRate(1 / conversionRate)} {fromCurrency}
									</p>
								) : null}
								<p className="pt-1 text-[12px] leading-snug text-gray-400">
									Banks and money transfer services usually give you less than this, because
									they add a fee or a margin.
								</p>
							</div>

							{/* Add Currency Modals */}
							<CurrencyModal
								isOpen={isFromModalOpen}
								onClose={() => setIsFromModalOpen(false)}
								onSelect={handleSelectCurrency("from")}
								currencies={currencies}
								selectedCurrency={fromCurrency}
								returnFocusTo={fromTriggerRef}
							/>

							<CurrencyModal
								isOpen={isToModalOpen}
								onClose={() => setIsToModalOpen(false)}
								onSelect={handleSelectCurrency("to")}
								currencies={currencies}
								selectedCurrency={toCurrency}
								returnFocusTo={toTriggerRef}
							/>
							</div>
						</LoadingRegion>

					<div className="order-3 min-w-0 rounded-2xl border border-slate-200 bg-white shadow-card h-full flex justify-center overflow-hidden">
						<ErrorBoundary label="The chart could not be displayed.">
							<ConversionChart
								data={history.data}
								/* The selected pair, not `history.base` / `history.quote`.
								   The history payload echoes them back, but only once it has
								   resolved — and changing the window changes the query key, which
								   drops `data` back to undefined for a frame. The quote is keyed
								   separately and survives that, so the header had a rate to print
								   and no currencies to print it between: "1 undefined = 1330.64
								   undefined". State cannot disagree with itself that way. */
								base={fromCurrency}
								quote={toCurrency}
								conversionRate={conversionRate}
								isLoading={isLoadingHistory}
								error={historyError}
								period={period}
								setPeriod={setPeriod}
								change={analytics?.change}
								anomalies={anomaliesInView(analytics)}
							/>
						</ErrorBoundary>
					</div>
				</div>

				{/* Analytics. Every surface below is independently flagged in
				    src/config/features.js, so this block can ship a piece at a
				    time. With every flag off it renders nothing at all and the
				    converter looks exactly as it did before. */}
				<div className="grid">
					<ErrorBoundary label="The analytics panel could not be displayed.">
						<AnalyticsPanel analytics={analytics} isLoading={isLoadingAnalytics} />
					</ErrorBoundary>
				</div>

				</div>
				</>
				)}

				{/* Footer. The ExchangeRate-API attribution link is a licence
				    requirement of the free tier we depend on, not decoration —
				    do not remove it without moving to a different feed. */}
				<footer className="bg-slate-100 text-center py-5 mt-2">
					{/* <div className="flex justify-center space-x-4 text-sm">
						<a
							href="https://github.com/Dolapo-A"
							target="_blank"
							rel="noopener noreferrer"
							className="text-blue-600 hover:underline"
						>
							GitHub
						</a>
						<a
							href="https://linkedin.com/in/dolapo-araoye-86ba31219/"
							target="_blank"
							rel="noopener noreferrer"
							className="text-blue-600 hover:underline"
						>
							LinkedIn
						</a>
					</div> */}

					<p className="text-xs text-gray-500 mt-3">
						Rates from{" "}
						<a
							href="https://www.exchangerate-api.com"
							target="_blank"
							rel="noopener noreferrer"
							className="underline hover:text-gray-700"
						>
							ExchangeRate-API
						</a>
						{quoteAsOf ? `, updated ${formatDate(String(quoteAsOf).slice(0, 10), { long: true })}` : ""}.
					</p>
					<p className="text-xs text-gray-500">
						Mid-market rates, the midpoint between buying and selling prices. For
						information only, not financial advice.
					</p>
					{/* <p className="text-xs text-gray-400 mt-1">Developed by Dolapo Araoye</p> */}
				</footer>
			</div>
		</>
	);
}

export default App;
