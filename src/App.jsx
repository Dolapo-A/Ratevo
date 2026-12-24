import { Analytics } from "@vercel/analytics/react";
import { useState, useEffect, useCallback, useRef } from "react";
import { useFetchCurrencies } from "./hooks/useFetchCurrencies";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster, toast } from "react-hot-toast";
import { useUserLocation } from "./hooks/useUserLocation";
import { PAGE, usePairRates } from "./hooks/usePairRates";
import { useAfter } from "./hooks/useAfter";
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
import { OlderRatesNotice, RatesFailed, SectionFailed, UnknownPair } from "./features/today/PairMessage";
import AlertsPage from "./features/alerts/AlertsPage";
import AccountPage from "./features/account/AccountPage";
import SaveNotice from "./features/account/SaveNotice";
import ComparePage from "./features/compare/ComparePage";
import { ROUTES, pairHref, replacePairInUrl, useHashLocation } from "./hooks/useHashRoute";
import { useSavedPairs } from "./hooks/useSavedPairs";
import { FEATURES } from "./config/features";
import { formatDate } from "./services/dateFormat";
import { DEFAULT_PERIOD, getPeriod } from "./config/periods";
import { useInsight } from "./hooks/useInsight";
import { pickTargetCurrency, selectCurrency } from "./services/currencyPair";
import { pastAmounts } from "./services/pastAmounts";
import { readAmount } from "./services/readAmount";
import { weakSide } from "./services/highInflation";
import { anomaliesInView, notReadyYet } from "./services/plainLanguage";
import { clearPendingAction, readPendingAction } from "./services/pendingAction";
import { EVENTS, track } from "./services/track";
import ErrorBoundary from "./components/ErrorBoundary";
import { IntelligenceCardSkeleton, NoteSkeleton } from "./components/Skeleton";

function App() {
	const { currencies } = useFetchCurrencies();
	const { locationData, isLoadingLocation } = useUserLocation();

	// Starts at 100 so the converter shows a real figure on arrival rather than an
	// empty dash.
	// Back from Google the page has reloaded, so the amount typed before signing in
	// is read from where it was kept.
	const [amount, setAmount] = useState(() => readPendingAction()?.amount ?? "100");
	// Which pair opens: the one in the link (#/pair/GBP-NGN), else the first the
	// visitor saved, else USD to their local currency (worked out below).
	const { route, pair: urlPair, period: urlPeriod, pairs: urlPairs, seq: urlSeq, view: urlView, unknown: urlUnknown } = useHashLocation();
	// An address with a code we don't have. The page says so and asks for nothing.
	// A currency the API has added since this build still counts as known.
	const unknown = urlUnknown && urlUnknown.codes.some((c) => !currencies[c]) ? urlUnknown : null;
	const savedPairs = useSavedPairs();
	const [startPair] = useState(() => urlPair ?? savedPairs.pairs[0] ?? null);
	const [fromCurrency, setFromCurrency] = useState(startPair?.base ?? "USD");
	const [toCurrency, setToCurrency] = useState(startPair?.quote ?? "");
	const [hasSetInitialCurrency, setHasSetInitialCurrency] = useState(Boolean(startPair));
	const pages = [
		{ route: ROUTES.home, label: "Today" },
		...(FEATURES.STRENGTH ? [{ route: ROUTES.rankings, label: "Rankings" }] : []),
		{ route: ROUTES.compare, label: "Compare" },
		// Alerts comes back here when the first alert type works. Until then the page
		// is at #/alerts, linked from the homepage.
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

	// The address bar follows the pair on screen, so it can always be shared. Not
	// from another page: coming back from signing in, the address already names the
	// pair to open, and the default pair would overwrite it before it was read.
	const routeRef = useRef(route);
	routeRef.current = route;
	useEffect(() => {
		if (routeRef.current !== ROUTES.home) return;
		if (unknown || !fromCurrency || !toCurrency || fromCurrency === toCurrency) return;
		// The period rides along only when it isn't the default, so everyday
		// links stay short (#/pair/USD-NGN) and a 90D view can still be shared.
		replacePairInUrl(
			fromCurrency,
			toCurrency,
			period === DEFAULT_PERIOD.historyDays ? undefined : period
		);
	}, [unknown, fromCurrency, toCurrency, period]);
	const currentPair = { base: fromCurrency, quote: toCurrency };
	const analyticsPeriod = getPeriod(period).analyticsDays;

	// The rate, chart and analysis are quoted the way the converter runs, so
	// swapping turns the whole page. A pair with a high-inflation currency also
	// gets a button by the rate that does the same swap, since one way round
	// reads much better than the other.
	const canTurn = fromCurrency !== toCurrency && weakSide(fromCurrency, toCurrency) !== null;

	// Below lg the pair view shows one section at a time (Overview, Analysis,
	// Data & methodology); from lg up it is a workspace that shows them all.
	const isWorkspace = useMediaQuery("(min-width: 1024px)", { immediate: true });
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
	const pair = usePairRates(fromCurrency, toCurrency, period, { unknown: Boolean(unknown) });
	const { state, analytics, isLoadingAnalytics, history } = pair;
	const isSlow = useAfter(state === PAGE.loading || isLoadingAnalytics, 4000);

	// On a first visit the pair also becomes the first of "Your currencies", so
	// the list isn't empty the first time someone sees it. Only once it has loaded:
	// a pair that can't be shown isn't worth keeping.
	const { isFirstVisit, add: savePair, mode: pairsMode, loading: pairsLoading } = savedPairs;
	const hasRates = state === PAGE.ready || state === PAGE.older;
	useEffect(() => {
		if (!isFirstVisit || !hasRates || fromCurrency === toCurrency) return;
		savePair({ base: fromCurrency, quote: toCurrency });
	}, [isFirstVisit, hasRates, fromCurrency, toCurrency, savePair]);

	// Leaving the sign-in page without signing in means the visitor changed their
	// mind, so nothing they were asked to sign in for is kept.
	const isGuest = pairsMode === "guest" && !pairsLoading;
	const wasOnAccount = useRef(onAccount);
	useEffect(() => {
		if (wasOnAccount.current && !onAccount && isGuest) clearPendingAction();
		wasOnAccount.current = onAccount;
	}, [onAccount, isGuest]);

	const pairName = `${fromCurrency}-${toCurrency}`;
	useEffect(() => {
		if (state === PAGE.failed || state === PAGE.older) track(EVENTS.failed, { pair: pairName, state });
	}, [state, pairName]);
	const retry = () => {
		track(EVENTS.retry, { pair: pairName, state });
		pair.retry();
	};

	// The AI pair summary, for the same pair and window as the analytics above,
	// so the words always describe the figures on screen. Behind its own flag.
	const insight = useInsight(
		fromCurrency,
		toCurrency,
		analyticsPeriod,
		FEATURES.INSIGHT_PANEL && !unknown
	);

	// `amount` is what was typed. Every figure comes from what it was read as, and
	// an amount that can't be read has no result at all.
	const amountRead = readAmount(amount).value;
	const amountNumber = amountRead ?? 0;

	const convertedAmount = amountRead === null
		? null
		: amountNumber <= 0 || fromCurrency === toCurrency
			? amountNumber
			: pair.rate === null
				? null
				: amountNumber * pair.rate;

	// Counts that the converter was used on a phone, once for each pair. Never the amount.
	const isPhone = useMediaQuery("(max-width: 767.98px)", { immediate: true });
	const counted = useRef(new Set());
	const handleAmountChange = (next) => {
		setAmount(next);
		if (!isPhone || counted.current.has(pairName)) return;
		counted.current.add(pairName);
		track(EVENTS.converter, { pair: pairName, state });
	};

	useEffect(() => {
		// A pair in the address wins over any default.
		if (hasSetInitialCurrency || savedPairs.loading || urlPair) return;

		// A signed-in visitor's pairs arrive after the page has started, so the
		// first of them is applied here rather than in startPair above.
		const firstSaved = savedPairs.pairs[0];
		if (firstSaved) {
			setFromCurrency(firstSaved.base);
			setToCurrency(firstSaved.quote);
			setHasSetInitialCurrency(true);
			return;
		}

		if (isLoadingLocation) return;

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
		hasSetInitialCurrency,
		fromCurrency,
		savedPairs.loading,
		savedPairs.pairs,
		urlPair,
	]);

	// What the same amount got at the start of each longer window. Only when both
	// legs of the quote are from the same day; services/pastAmounts.js has the rest
	// of the rules.
	const past =
		fromCurrency === toCurrency
			? null
			: pastAmounts({
					amount: amountNumber,
					rate: pair.rate,
					rateDate: pair.date,
					moves: analytics?.moves,
				});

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

	// Fixing an address with a wrong code: once both codes are right, open that pair.
	const handleFixPair = (side, code) => {
		const next = { base: unknown.base, quote: unknown.quote, [side]: code };
		const ok = currencies[next.base] && currencies[next.quote];
		window.location.hash = ok ? pairHref(next.base, next.quote) : `#/pair/${next.base}-${next.quote}`;
	};

	// The four Overview cards. Their order in the document is the order on screen, so
	// the tab key and a screen reader follow the layout at every width.
	const cardOrder = isWorkspace
		? ["pairs", "hero", "conv", "chart"]
		: isPhone
			? ["conv", "hero", "chart", "pairs"]
			: ["hero", "conv", "chart", "pairs"];
	const chartStatus = isLoadingAnalytics ? "loading" : pair.analyticsFailed ? "failed" : "loaded";
	const cards = {
		pairs: (
			<aside key="pairs" aria-label="Your saved currency pairs" className="today-pairs min-w-0">
				<YourCurrencies
					pairs={savedPairs.pairs}
					mode={savedPairs.mode}
					isLoading={savedPairs.loading}
					localCount={savedPairs.localCount}
					current={currentPair}
					isCurrentSaved={savedPairs.has(currentPair)}
					save={hasRates ? "on" : state === PAGE.loading ? "disabled" : "hidden"}
					onSave={(wanted) => {
						track(EVENTS.saveTapped, { pair: `${wanted.base}-${wanted.quote}`, state: pairsMode });
						savePair(wanted, { amount });
					}}
					onRemove={savedPairs.remove}
				/>
			</aside>
		),
		hero: (
			<div key="hero" className="today-hero min-w-0">
				<PairHero
					analytics={analytics}
					base={fromCurrency}
					quote={toCurrency}
					isLoading={isLoadingAnalytics}
					isSlow={isSlow}
					currentRate={pair.rate}
					failed={pair.analyticsFailed}
					onRetry={retry}
					onOpenDetail={openDetail}
					onTurn={canTurn ? handleSwapCurrencies : undefined}
				/>
			</div>
		),
		conv: (
			<div key="conv" className="today-conv min-w-0">
				<Converter
					amount={amount}
					onAmountChange={handleAmountChange}
					onAmountProblem={(problem) => track(EVENTS.amountMessage, { pair: pairName, state: problem })}
					fromCurrency={fromCurrency}
					toCurrency={toCurrency}
					currencies={currencies}
					conversionRate={pair.rate}
					convertedAmount={convertedAmount}
					isConverting={state === PAGE.loading}
					isPickingTarget={!toCurrency}
					past={past}
					isLoadingPast={isLoadingAnalytics && amountNumber > 0}
					onSelect={handleSelectCurrency}
					onSwap={handleSwapCurrencies}
				/>
			</div>
		),
		chart: (
			<div
				key="chart"
				className="today-chart min-w-0 overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-card"
			>
				<ErrorBoundary label="We couldn't show the chart.">
					<ConversionChart
						data={history?.data ?? []}
						/* The selected pair, not `history.base` / `history.quote`: the
						   history payload only echoes them once it resolves, and a window
						   change drops `data` to undefined for a frame. */
						base={fromCurrency}
						quote={toCurrency}
						isLoading={pair.isLoadingHistory}
						error={pair.historyFailed}
						onRetry={retry}
						period={period}
						setPeriod={setPeriod}
						change={analytics?.change}
						status={chartStatus}
						available={pair.noHistory ? 0 : analytics?.coverage?.available}
						anomalies={anomaliesInView(analytics)}
					/>
				</ErrorBoundary>
			</div>
		),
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

			<SaveNotice notice={savedPairs.notice} onRetry={savedPairs.retrySave} onDismiss={savedPairs.dismissNotice} />

			<div className="flex flex-col min-h-screen bg-slate-50 px-4 pb-28 md:pb-0 lg:px-6">
				<Analytics />
				{/* Top bar on wider screens, tab bar along the bottom of a phone. */}
				<AppNav
					pages={pages}
					route={activeRoute}
					asOf={pair.date ? formatDate(pair.date) : null}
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
				) : unknown ? (
					<UnknownPair {...unknown} currencies={currencies} onPick={handleFixPair} />
				) : state === PAGE.failed ? (
					<main>
						<RatesFailed onRetry={retry} />
						<div className="mx-auto mt-4 w-full max-w-[1600px]">{cards.pairs}</div>
					</main>
				) : (
				<main>
				<p role="status" className="sr-only">
					{state === PAGE.loading && toCurrency
						? `Loading ${fromCurrency} to ${toCurrency} rates${isSlow ? ". Still loading." : ""}`
						: ""}
				</p>
				{state === PAGE.older && <OlderRatesNotice date={pair.date ? formatDate(pair.date).replace(/ \d{4}$/, "") : null} onRetry={retry} />}

				{/* Below lg: three sections, one at a time. From lg up: the workspace,
				    every section at once, laid out by .today-grid in index.css. */}
				<SectionNav value={section} onChange={showSection} />

				<div className="today-grid mx-auto mt-3 w-full max-w-[1600px] lg:mt-4">
					{/* Overview: the quick check. */}
					<div id="section-overview" className="today-group" data-active={section === "overview"}>
						{cardOrder.map((id) => cards[id])}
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
										<FullPicture analytics={analytics} base={fromCurrency} quote={toCurrency} />
									) : isLoadingAnalytics ? (
										<IntelligenceCardSkeleton />
									) : (
										<div className="rounded-[20px] border border-slate-200 bg-white shadow-card">
											{pair.analyticsFailed ? (
												<SectionFailed title="We couldn’t load the full picture" onRetry={retry} />
											) : (
												<p className="px-6 py-10 text-center text-[15px] text-slate-600">{notReadyYet(period, 0)}</p>
											)}
										</div>
									)}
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
								{isLoadingAnalytics ? (
									<NoteSkeleton lines={2} />
								) : (
									<DataAndMethodology analytics={analytics} defaultOpen={!isWorkspace} />
								)}
							</div>
						)}
					</div>
				</div>
				</main>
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

					<p className="text-xs text-slate-600 mt-3">
						Rates from{" "}
						<a
							href="https://www.exchangerate-api.com"
							target="_blank"
							rel="noopener noreferrer"
							className="underline hover:text-slate-900"
						>
							ExchangeRate-API
						</a>
						{pair.date ? `, updated ${formatDate(pair.date, { long: true })}` : ""}.
					</p>
					<p className="text-xs text-slate-600">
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
