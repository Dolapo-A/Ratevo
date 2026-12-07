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
import { FullPicture, PairHero } from "./features/today/PairView";
import PairInsight from "./features/analytics/PairInsight";
import CurrencyRankings from "./features/rankings/CurrencyRankings";
import AppNav from "./components/AppNav";
import YourCurrencies from "./features/today/YourCurrencies";
import AlertsPage from "./features/alerts/AlertsPage";
import { ROUTES, replacePairInUrl, useHashLocation } from "./hooks/useHashRoute";
import { useSavedPairs } from "./hooks/useSavedPairs";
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
	// Which pair opens: the one in the link (#/pair/GBP-NGN), else the first the
	// visitor saved, else USD to their local currency (worked out below).
	const { route, pair: urlPair } = useHashLocation();
	const savedPairs = useSavedPairs();
	const [startPair] = useState(() => urlPair ?? savedPairs.pairs[0] ?? null);
	const [fromCurrency, setFromCurrency] = useState(startPair?.base ?? "USD");
	const [toCurrency, setToCurrency] = useState(startPair?.quote ?? "");
	const [convertedAmount, setConvertedAmount] = useState(null);
	const [isFromModalOpen, setIsFromModalOpen] = useState(false);
	const [isToModalOpen, setIsToModalOpen] = useState(false);
	// The dialogs hand focus back to these on close. Capturing whatever happened
	// to be focused instead would record <body> for every mouse user, and
	// "restore focus to <body>" is the same as losing the user's place.
	const fromTriggerRef = useRef(null);
	const toTriggerRef = useRef(null);
	const [hasSetInitialCurrency, setHasSetInitialCurrency] = useState(Boolean(startPair));
	const pages = [
		{ route: ROUTES.home, label: "Today" },
		...(FEATURES.STRENGTH ? [{ route: ROUTES.rankings, label: "Rankings" }] : []),
		{ route: ROUTES.alerts, label: "Alerts" },
	];
	const onRankings = FEATURES.STRENGTH && route === ROUTES.rankings;
	const onAlerts = route === ROUTES.alerts;
	const activeRoute = onRankings ? ROUTES.rankings : onAlerts ? ROUTES.alerts : ROUTES.home;

	// A pair link opened from "Your currencies" (or pasted in) switches the page
	// to that pair.
	useEffect(() => {
		if (!urlPair) return;
		setFromCurrency(urlPair.base);
		setToCurrency(urlPair.quote);
		setHasSetInitialCurrency(true);
	}, [urlPair?.base, urlPair?.quote]); // eslint-disable-line react-hooks/exhaustive-deps

	// The address bar follows the pair on screen, so it can always be shared.
	// On a first visit the pair also becomes the first of "Your currencies", so
	// the list isn't empty the first time someone sees it.
	const { isFirstVisit, add: savePair } = savedPairs;
	useEffect(() => {
		if (!fromCurrency || !toCurrency || fromCurrency === toCurrency) return;
		replacePairInUrl(fromCurrency, toCurrency);
		if (isFirstVisit) savePair({ base: fromCurrency, quote: toCurrency });
	}, [fromCurrency, toCurrency, isFirstVisit, savePair]);
	const currentPair = { base: fromCurrency, quote: toCurrency };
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

	// What the same amount got 30 days ago. Answers "am I getting more or less
	// than last month?" in money.
	//
	// "Then" is the rate the engine actually recorded at the start of its 30D
	// window, with its date, not a level back-solved from today's rate and a
	// percentage. It is shown only when the converter's rate is from the same
	// day the engine's window ends on (both legs of the quote included), so the
	// difference is between two recorded rates exactly one window apart. On any
	// other day the line is left out rather than mixing two sources.
	const move30 = analytics?.moves?.["30"] ?? null;
	const quoteDay = quote?.base?.asOf && quote.base.asOf === quote?.quote?.asOf ? String(quote.base.asOf).slice(0, 10) : null;
	const monthAgo =
		conversionRate &&
		amountNumber > 0 &&
		fromCurrency !== toCurrency &&
		Number.isFinite(move30?.from) &&
		quoteDay !== null &&
		quoteDay === move30.toDate
			? {
					then: amountNumber * move30.from,
					diff: amountNumber * conversionRate - amountNumber * move30.from,
					date: move30.fromDate,
				}
			: null;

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

			<div className="flex flex-col min-h-screen bg-slate-50 px-4 pb-28 md:pb-0 lg:px-6">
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

				{/* Top bar on wider screens, tab bar along the bottom of a phone. */}
				<AppNav
					pages={pages}
					route={activeRoute}
					asOf={quoteAsOf ? formatDate(String(quoteAsOf).slice(0, 10)) : null}
				/>

				{onAlerts ? (
					<AlertsPage />
				) : onRankings ? (
					<main className="w-full max-w-[1600px] m-auto mt-4">
						<ErrorBoundary label="The currency rankings could not be displayed.">
							<CurrencyRankings currencies={currencies} />
						</ErrorBoundary>
					</main>
				) : (
				<>

				<div className="mx-auto mt-2 grid w-full max-w-[1600px] gap-5 lg:mt-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-6">
				<aside aria-label="Your saved currency pairs" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
					<YourCurrencies
						pairs={savedPairs.pairs}
						current={currentPair}
						isCurrentSaved={savedPairs.has(currentPair)}
						onSave={savedPairs.add}
						onRemove={savedPairs.remove}
					/>
				</aside>
				<div className="min-w-0">
				<div className="flex min-w-0 flex-col gap-5 lg:gap-6">
				{/* The rate and the converter share one card: what today's rate is,
				    what it means, and what your amount gets, in one glance. */}
				<PairHero
					analytics={analytics}
					base={fromCurrency}
					quote={toCurrency}
					isLoading={isLoadingAnalytics}
				>
						<LoadingRegion
							isLoading={isConvertingRate}
							label="Conversion"
							className="min-w-0"
						>
						<div className="min-w-0">
							{/* Title */}
							<h2 className="text-[15px] font-semibold mb-1 tracking-tight">
								Convert
							</h2>
							<p className="text-gray-500 text-[13px] mb-4">
								Enter an amount and choose your currencies
							</p>

							{/* Amount Input Section */}
							<div className="mb-4">
								<label className="block text-[13.5px] text-slate-600 mb-1.5">You convert</label>
								<div className="px-3 py-2.5 rounded-2xl bg-white border border-gray-200 flex justify-between items-center gap-3 figure-fit">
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
								<label className="block text-[13.5px] text-slate-600 mb-1.5">
									You get <span className="text-[12px] text-gray-400">(at the mid-market rate)</span>
								</label>
								<div className="px-3 py-2.5 rounded-2xl bg-white border border-gray-200 flex justify-between items-center gap-3 figure-fit">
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
									<span className="figure-fit__value min-w-0 flex-1 text-right font-semibold text-slate-900">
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
												<span className="figure-fit__unit ml-1.5 text-sm font-semibold text-slate-500">
													{toCurrency}
												</span>
											</>
										)}
									</span>
								</div>
							</div>

							{/* Conversion Details */}
							<div className="bg-gray-50 rounded-2xl p-4 mb-6 space-y-2">
								<div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[14px]">
									<span className="text-slate-600">The other way</span>
									{isConvertingRate ? (
										<InlineValueSkeleton widthClass="w-28" />
									) : (
										<span className="num tabular-nums text-slate-900">
											1 {toCurrency} ={" "}
											{conversionRate && fromCurrency !== toCurrency ? formatRate(1 / conversionRate) : "—"}{" "}
											{fromCurrency}
										</span>
									)}
								</div>
								{monthAgo ? (
									<p className="num text-[13px] leading-snug tabular-nums text-slate-700" data-month-ago>
										On {formatDate(monthAgo.date)}, {groupDigits(amount)} {fromCurrency} got {formatConverted(monthAgo.then, toCurrency)}, so you get{" "}
										<b className={monthAgo.diff >= 0 ? "text-direction-up" : "text-direction-down"}>
											{formatConverted(Math.abs(monthAgo.diff), toCurrency)} {monthAgo.diff >= 0 ? "more" : "less"}
										</b>{" "}
										today.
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
				</PairHero>

				{FEATURES.INSIGHT_PANEL && (
					<div className="min-w-0">
						<ErrorBoundary label="The AI summary could not be displayed.">
							<PairInsight
								response={insight.response}
								isLoading={insight.isLoading}
								error={insight.error}
							/>
						</ErrorBoundary>
					</div>
				)}

				{FEATURES.INTELLIGENCE && (
					<ErrorBoundary label="The full picture could not be displayed.">
						{analytics ? (
							<FullPicture analytics={analytics} base={fromCurrency} quote={toCurrency} />
						) : isLoadingAnalytics ? (
							<IntelligenceCardSkeleton />
						) : null}
					</ErrorBoundary>
				)}

					<div className="min-w-0 rounded-[20px] border border-slate-200 bg-white shadow-card flex justify-center overflow-hidden">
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
