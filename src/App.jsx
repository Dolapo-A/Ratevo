import { Analytics } from "@vercel/analytics/react";
import { useState, useEffect, useCallback } from "react";
import { useFetchCurrencies } from "./hooks/useFetchCurrencies";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster, toast } from "react-hot-toast";
import { useUserLocation } from "./hooks/useUserLocation";
import { useQuote } from "./hooks/useQuote";
import { useConversionHistory } from "./hooks/useConversionHistory";
import ConversionChart from "./components/ConversionChart";
import AnalyticsPanel, { DataAndMethodology } from "./features/analytics/AnalyticsPanel";
import Converter from "./features/today/Converter";
import SectionNav from "./features/today/SectionNav";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { FullPicture, PairHero } from "./features/today/PairView";
import PairInsight from "./features/analytics/PairInsight";
import CurrencyRankings from "./features/rankings/CurrencyRankings";
import AppNav from "./components/AppNav";
import YourCurrencies from "./features/today/YourCurrencies";
import AlertsPage from "./features/alerts/AlertsPage";
import AccountPage from "./features/account/AccountPage";
import ComparePage from "./features/compare/ComparePage";
import { ROUTES, replacePairInUrl, useHashLocation } from "./hooks/useHashRoute";
import { useSavedPairs } from "./hooks/useSavedPairs";
import { FEATURES } from "./config/features";
import { formatDate } from "./services/dateFormat";
import { DEFAULT_PERIOD, getPeriod } from "./config/periods";
import { useAnalytics } from "./hooks/useAnalytics";
import { useInsight } from "./hooks/useInsight";
import { pickTargetCurrency, selectCurrency } from "./services/currencyPair";
import { pastAmounts } from "./services/pastAmounts";
import { quoteOrder, weakSide } from "./services/highInflation";
import { anomaliesInView } from "./services/plainLanguage";
import ErrorBoundary from "./components/ErrorBoundary";
import { IntelligenceCardSkeleton, NoteSkeleton } from "./components/Skeleton";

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
	const { route, pair: urlPair, period: urlPeriod, pairs: urlPairs, seq: urlSeq, view: urlView } = useHashLocation();
	const savedPairs = useSavedPairs();
	const [startPair] = useState(() => urlPair ?? savedPairs.pairs[0] ?? null);
	const [fromCurrency, setFromCurrency] = useState(startPair?.base ?? "USD");
	const [toCurrency, setToCurrency] = useState(startPair?.quote ?? "");
	const [convertedAmount, setConvertedAmount] = useState(null);
	const [hasSetInitialCurrency, setHasSetInitialCurrency] = useState(Boolean(startPair));
	const pages = [
		{ route: ROUTES.home, label: "Today" },
		...(FEATURES.STRENGTH ? [{ route: ROUTES.rankings, label: "Rankings" }] : []),
		{ route: ROUTES.compare, label: "Compare" },
		{ route: ROUTES.alerts, label: "Alerts" },
	];
	const onRankings = FEATURES.STRENGTH && route === ROUTES.rankings;
	const onCompare = route === ROUTES.compare;
	const onAlerts = route === ROUTES.alerts;
	const onAccount = route === ROUTES.account;
	const activeRoute = onAccount
		? ROUTES.account
		: onRankings
		? ROUTES.rankings
		: onCompare
			? ROUTES.compare
			: onAlerts
				? ROUTES.alerts
				: ROUTES.home;

	// One period, driving both the chart and the analytics. Selecting 3M on the
	// chart now gives 3M analytics without a second click.
	const [period, setPeriod] = useState(
		() => (urlPair && urlPeriod ? getPeriod(urlPeriod).historyDays : DEFAULT_PERIOD.historyDays)
	);

	// A pair link opened from "Your currencies" or a Rankings row (or pasted in)
	// switches the page to that pair, and to its period when the link carries one.
	useEffect(() => {
		if (!urlPair) return;
		setFromCurrency(urlPair.base);
		setToCurrency(urlPair.quote);
		setHasSetInitialCurrency(true);
		if (urlPeriod) setPeriod(getPeriod(urlPeriod).historyDays);
	}, [urlPair?.base, urlPair?.quote, urlPeriod, urlSeq]); // eslint-disable-line react-hooks/exhaustive-deps

	// The address bar follows the pair on screen, so it can always be shared.
	// On a first visit the pair also becomes the first of "Your currencies", so
	// the list isn't empty the first time someone sees it.
	const { isFirstVisit, add: savePair } = savedPairs;
	useEffect(() => {
		if (!fromCurrency || !toCurrency || fromCurrency === toCurrency) return;
		// The period rides along only when it isn't the default, so everyday
		// links stay short (#/pair/USD-NGN) and a 90D view can still be shared.
		replacePairInUrl(
			fromCurrency,
			toCurrency,
			period === DEFAULT_PERIOD.historyDays ? undefined : period
		);
		if (isFirstVisit) savePair({ base: fromCurrency, quote: toCurrency });
	}, [fromCurrency, toCurrency, period, isFirstVisit, savePair]);
	const currentPair = { base: fromCurrency, quote: toCurrency };
	const analyticsPeriod = getPeriod(period).analyticsDays;

	// The way round the rate, chart and analysis are quoted. A pair with a
	// high-inflation currency puts the other currency first (1 USD = 1,384 NGN)
	// even when the converter goes from NGN to USD. The visitor can turn it
	// round; `turnedPair` remembers which pair they did that for, so the choice
	// doesn't carry over to the next one.
	const [turnedPair, setTurnedPair] = useState(null);
	const pairId = `${fromCurrency}-${toCurrency}`;
	const defaultView = quoteOrder(fromCurrency, toCurrency);
	const isTurned = turnedPair === pairId;
	const view = isTurned ? { base: defaultView.quote, quote: defaultView.base } : defaultView;
	const canTurn = fromCurrency !== toCurrency && weakSide(fromCurrency, toCurrency) !== null;

	// Below lg the pair view shows one section at a time (Overview, Analysis,
	// Data & methodology); from lg up it is a workspace that shows them all.
	const isWorkspace = useMediaQuery("(min-width: 1024px)");
	const [section, setSection] = useState("overview");
	const showSection = useCallback((next) => {
		setSection(next);
		// Start the new section at its top, not wherever the last one was
		// scrolled to. Only when the reader is already below the switcher.
		const nav = document.querySelector('[aria-label="Sections of this pair"]');
		if (nav && nav.getBoundingClientRect().top <= 0) {
			const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
			const top = window.scrollY + document.getElementById("section-overview").getBoundingClientRect().top - nav.offsetHeight - 8;
			window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
		}
	}, []);
	// The score chip in the rate card links to the full picture. On a phone that
	// lives in Analysis, so switch there first, then scroll to it.
	const openDetail = useCallback(
		(id) => {
			if (!isWorkspace) setSection("analysis");
			requestAnimationFrame(() => {
				const el = document.getElementById(id);
				if (!el) return;
				const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
				el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
			});
		},
		[isWorkspace]
	);

	// The period filter shows each window's own change under its label. The
	// engine returns `change` for every window on every request, so one fetch
	// serves all six options. React Query shares the cache entry with
	// AnalyticsPanel — same key, so this adds no request.
	// One analytics request for the page. The period filter and the intelligence
	// card both read from it, and the panel below receives it rather than asking
	// again — so there is one source for the figures on screen.
	const { analytics, isLoadingAnalytics } = useAnalytics(
		view.base,
		view.quote,
		analyticsPeriod
	);

	// The AI pair summary, for the same pair and window as the analytics above,
	// so the words always describe the figures on screen. Behind its own flag.
	const insight = useInsight(
		view.base,
		view.quote,
		analyticsPeriod,
		FEATURES.INSIGHT_PANEL
	);

	const {
		history,
		queryError: historyError,
		isLoading: isLoadingHistory,
	} = useConversionHistory(view.base, view.quote, period);

	const {
		quote,
		queryError: quoteError,
		isLoading: isLoadingQuote,
	} = useQuote(fromCurrency, toCurrency);

	// The input is held as raw digits and grouped for display, so grouping commas
	// never re-enter the value on the next keystroke.
	const amountNumber = Number(amount) || 0;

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
		if (hasSetInitialCurrency || savedPairs.loading) return;

		// A signed-in visitor's pairs arrive after the page has started, so the
		// first of them is applied here rather than in startPair above.
		const firstSaved = savedPairs.pairs[0];
		if (firstSaved) {
			setFromCurrency(firstSaved.base);
			setToCurrency(firstSaved.quote);
			setHasSetInitialCurrency(true);
			return;
		}

		if (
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
		savedPairs.loading,
		savedPairs.pairs,
	]);

	const conversionRate = quote?.rate ?? null;

	// What the same amount got at the start of each longer window. Only when both
	// legs of the quote are from the same day; services/pastAmounts.js has the rest
	// of the rules.
	const quoteDay = quote?.base?.asOf && quote.base.asOf === quote?.quote?.asOf ? String(quote.base.asOf).slice(0, 10) : null;
	const past =
		fromCurrency === toCurrency
			? null
			: pastAmounts({
					amount: amountNumber,
					rate: conversionRate,
					rateDate: quoteDay,
					moves: analytics?.moves,
					inverted: view.base !== fromCurrency,
				});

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

				{onAccount ? (
					<AccountPage view={urlView} />
				) : onAlerts ? (
					<AlertsPage />
				) : onCompare ? (
					<main className="w-full max-w-[1600px] m-auto mt-4">
						<ErrorBoundary label="We couldn't show the pair comparison.">
							<ComparePage
								// A new compare link (pasted, or from back/forward) starts afresh.
								key={urlSeq ?? 0}
								currencies={currencies}
								savedPairs={savedPairs.pairs}
								initial={{ pairs: urlPairs, period: urlPeriod }}
							/>
						</ErrorBoundary>
					</main>
				) : onRankings ? (
					<main className="w-full max-w-[1600px] m-auto mt-4">
						<ErrorBoundary label="We couldn't show the currency rankings.">
							<CurrencyRankings currencies={currencies} />
						</ErrorBoundary>
					</main>
				) : (
				<>

				{/* Below lg: three sections, one at a time. From lg up: the workspace,
				    every section at once, laid out by .today-grid in index.css. */}
				<SectionNav value={section} onChange={showSection} />

				<div className="today-grid mx-auto mt-3 w-full max-w-[1600px] lg:mt-4">
					{/* Overview: the quick check. */}
					<div id="section-overview" className="today-group" data-active={section === "overview"}>
						<aside aria-label="Your saved currency pairs" className="today-pairs min-w-0">
							<YourCurrencies
								pairs={savedPairs.pairs}
								mode={savedPairs.mode}
								isLoading={savedPairs.loading}
								localCount={savedPairs.localCount}
								current={currentPair}
								isCurrentSaved={savedPairs.has(currentPair)}
								onSave={savedPairs.add}
								onRemove={savedPairs.remove}
							/>
						</aside>

						<div className="today-hero min-w-0">
							<PairHero
								analytics={analytics}
								base={view.base}
								quote={view.quote}
								isLoading={isLoadingAnalytics}
								onOpenDetail={openDetail}
								onTurn={canTurn ? () => setTurnedPair(isTurned ? null : pairId) : undefined}
							/>
						</div>

						<div className="today-conv min-w-0">
							<Converter
								amount={amount}
								onAmountChange={setAmount}
								fromCurrency={fromCurrency}
								toCurrency={toCurrency}
								currencies={currencies}
								conversionRate={conversionRate}
								convertedAmount={convertedAmount}
								isConverting={isConvertingRate}
								isPickingTarget={isLoadingLocation || isLoadingCurrencies || isLoadingQuote}
								past={past}
								onSelect={handleSelectCurrency}
								onSwap={handleSwapCurrencies}
							/>
						</div>

						<div className="today-chart min-w-0 overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-card">
							<ErrorBoundary label="We couldn't show the chart.">
								<ConversionChart
									data={history.data}
									/* The selected pair, not `history.base` / `history.quote`: the
									   history payload only echoes them once it resolves, and a window
									   change drops `data` to undefined for a frame. */
									base={view.base}
									quote={view.quote}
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

					{/* Analysis: interpretation and the detail behind the summary. */}
					<div id="section-analysis" className="today-group" data-active={section === "analysis"}>
						{FEATURES.INSIGHT_PANEL && (
							<div className="today-insight min-w-0">
								<ErrorBoundary label="We couldn't show the AI summary.">
									<PairInsight response={insight.response} isLoading={insight.isLoading} error={insight.error} />
								</ErrorBoundary>
							</div>
						)}

						{FEATURES.INTELLIGENCE && (
							<div className="today-full min-w-0">
								<ErrorBoundary label="We couldn't show the full picture.">
									{analytics ? (
										<FullPicture analytics={analytics} base={view.base} quote={view.quote} />
									) : isLoadingAnalytics ? (
										<IntelligenceCardSkeleton />
									) : null}
								</ErrorBoundary>
							</div>
						)}

						<div className="today-more min-w-0">
							<ErrorBoundary label="We couldn't show the comparison and unusual days.">
								<AnalyticsPanel analytics={analytics} isLoading={isLoadingAnalytics} />
							</ErrorBoundary>
						</div>
					</div>

					{/* Data & methodology: for the reader who goes looking. */}
					<div id="section-data" className="today-group" data-active={section === "data"}>
						{(FEATURES.COVERAGE || FEATURES.MISSING_DAYS) && (
							<div className="today-data min-w-0">
								{analytics ? (
									<DataAndMethodology analytics={analytics} defaultOpen={!isWorkspace} />
								) : (
									<NoteSkeleton lines={2} />
								)}
							</div>
						)}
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
						These are mid-market rates, the midpoint between buying and selling prices. They&apos;re for
						information only and aren&apos;t financial advice.
					</p>
					{/* <p className="text-xs text-gray-400 mt-1">Developed by Dolapo Araoye</p> */}
				</footer>
			</div>
		</>
	);
}

export default App;
