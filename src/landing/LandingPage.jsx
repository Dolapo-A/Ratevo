import { useMemo, useReducer, useState } from "react";
import { ArrowRightIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import Picker from "../components/Picker";
import { ScoreBreakdown } from "../features/today/PairView";
import { RankingsTable } from "../features/rankings/CurrencyRankings";
import { barScale, categoryRows } from "../features/rankings/rankingView";
import { REGIONS } from "../config/currencyRegions";
import { fmtRate } from "../services/rateFormat";
import { rangePositionPhrase } from "../services/plainLanguage";
import { PLANNED } from "../config/planned";
import { FAQ } from "./content";
import { SITE } from "./site";
import { SNAPSHOT, pairKey, sliceHistory } from "./snapshot";
import { useLatestSnapshot, usePairInsight } from "./latestSnapshot";
import { datelessInsight } from "./dateless";
import { initialSelection, selectionReducer } from "./selection";
import { PairName, RatesTag, SavedPairsPreview } from "./fragments";
import { Reveal } from "./motion";
import Dashboard from "./Dashboard";
import GlobeSection from "./GlobeSection";

/**
 * Ratevo's landing page, served at "/" and prerendered to static HTML at build
 * time (see entry-server.js and scripts/prerender.mjs), so search engines and
 * AI crawlers read the whole page without running JavaScript.
 *
 * The page is organised around the questions a person has about a rate, each
 * answered by the app's own components, fed by a stored snapshot of real
 * figures (snapshot.js), and shown without a date. When it opens, the page asks
 * for a newer snapshot and swaps the whole set over (latestSnapshot.js), so its
 * figures match the app's.
 * One shared selection (selection.js) drives the hero form, the dashboard and
 * the globe. Section ids come from LANDING_ANCHORS
 * in legacyRedirect.js: an id missing from that list would be redirected to
 * the app.
 */

const wrap = "mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8";
const h2 = "text-balance text-[clamp(1.9rem,3.6vw,3rem)] font-bold leading-[1.05] tracking-[-0.03em] text-slate-900";
const lead = "mt-4 max-w-[60ch] text-pretty text-[17px] leading-relaxed text-slate-600";
const btnPrimary =
	"pressable focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-measured px-6 text-[15.5px] font-semibold text-white shadow-[0_2px_6px_rgba(28,57,168,.25)] hover:bg-measured-deep";
const btnQuiet =
	"pressable focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-6 text-[15.5px] font-semibold text-slate-800 hover:border-slate-400 hover:bg-slate-50";

function Header() {
	return (
		<header className="relative z-10">
			<div className={`${wrap} flex items-center justify-between gap-4 py-4`}>
				<a href="/" className="focus-ring flex items-center gap-2.5 rounded-xl text-slate-900" aria-label="Ratevo home">
					<img src="/logo.svg" alt="" className="h-8 w-8" width="32" height="32" />
					<span className="text-[19px] font-bold tracking-tight">Ratevo</span>
				</a>
				<nav aria-label="Main" className="flex items-center gap-1">
					<a href="#questions" className="focus-ring hidden rounded-full px-4 py-2 text-[14.5px] font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 md:inline-block">
						What it shows
					</a>
					<a href="#how" className="focus-ring hidden rounded-full px-4 py-2 text-[14.5px] font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 md:inline-block">
						How it works
					</a>
					<a href="#faq" className="focus-ring hidden rounded-full px-4 py-2 text-[14.5px] font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 md:inline-block">
						Questions
					</a>
					<a
						href={SITE.appPath}
						className="pressable focus-ring ml-2 inline-flex min-h-[40px] items-center rounded-full bg-slate-900 px-4 text-[14.5px] font-semibold text-white hover:bg-slate-700"
					>
						Open Ratevo
					</a>
				</nav>
			</div>
		</header>
	);
}

function Hero({ snapshot, selection, dispatch, summary }) {
	return (
		<section id="hero" aria-labelledby="hero-title" className="relative">
			<div className={`${wrap} pb-12 pt-8 text-center lg:pb-14 lg:pt-12`}>
				<h1
					id="hero-title"
					className="mx-auto max-w-[20ch] text-balance text-[clamp(2.6rem,5.4vw,4.6rem)] font-bold leading-[1] tracking-[-0.04em] text-slate-900"
				>
					Understand the world&apos;s currencies.
				</h1>
				<p className="mx-auto mt-5 max-w-[52ch] text-pretty text-[18px] leading-relaxed text-slate-600 sm:text-[20px]">
					Convert between 161 currencies and find out, in plain words, how today&apos;s rate compares with recent weeks.
				</p>
				<p className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-[15px]">
					<a href={SITE.appPath} className={btnPrimary}>
						Open Ratevo
						<ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
					</a>
					<a href="#how" className="focus-ring rounded font-semibold text-slate-700 underline-offset-4 hover:underline">
						See how it works
					</a>
				</p>
				{/* <CheckPair selection={selection} dispatch={dispatch} /> */}
			</div>
			<div className="mx-auto w-full max-w-[1360px] px-3 pb-20 sm:px-6 lg:px-8 lg:pb-28">
				<Dashboard snapshot={snapshot} selection={selection} dispatch={dispatch} summary={summary} />
			</div>
		</section>
	);
}

function ScoreSection({ pair }) {
	const { analytics, base, quote } = pair;
	return (
		<section id="questions" aria-labelledby="questions-title" className="border-t border-slate-200 bg-white py-20 lg:py-28">
			<div className={wrap}>
				<Reveal className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
					<h2 id="questions-title" className={`${h2} max-w-[16ch]`}>
						One number for how a pair has moved
					</h2>
					<p className="max-w-[56ch] text-pretty text-[17px] leading-relaxed text-slate-600">
						The Ratevo Trend Score turns a pair&apos;s last 30 days into a number from 0 to 100. It looks at how far
						the rate moved, whether it&apos;s speeding up or slowing down, which way it&apos;s heading and how steady
						it&apos;s been. You can see what each part adds. This is {base} to {quote}, exactly as the app shows it.
					</p>
				</Reveal>
				<div className="mt-10">
					<RatesTag>
						<PairName base={base} quote={quote} />
					</RatesTag>
				</div>
				{/* id="full-picture": the pair card's score pill links here, as it does in the app. */}
				<div
					id="full-picture"
					key={`${base}-${quote}`}
					className="lp-swap mt-3 scroll-mt-6 rounded-2xl bg-white shadow-card"
				>
					<ScoreBreakdown analytics={analytics} base={base} quote={quote} />
				</div>
			</div>
		</section>
	);
}

/** The first sentence of the AI summary, for the how-it-works track. */
function firstSentence(text) {
	const match = String(text || "").match(/^.*?[.!?](?=\s|$)/);
	return (match ? match[0] : String(text || "")).trim();
}

function HowItWorks({ pair, insight }) {
	const { analytics, base, quote } = pair;
	const r = analytics.range;
	const days = r?.days ?? analytics.period;
	const position = Number.isFinite(r?.position) ? r.position : null;
	// This step says AI wrote it, so a summary from the page's own templates isn't used.
	const byAI = insight?.provenance?.writtenBy !== "template";
	const summary = byAI ? datelessInsight(insight)?.insight?.summary : null;
	const steps = [
		{
			title: "Ratevo saves the rate once a day",
			body: "It saves the mid-market rate for every currency, so there's a daily history to compare today with.",
			carry: `1 ${base} = ${fmtRate(analytics.currentRate)} ${quote}`,
			tone: "rate",
		},
		{
			title: "Then it does the maths",
			body: "Ratevo works out the range, the direction, how much the rate usually moves, any unusual days and the score. If a day is missing, it tells you.",
			carry: `Low ${fmtRate(r.low, analytics.currentRate)}, high ${fmtRate(r.high, analytics.currentRate)}${position !== null ? `: ${rangePositionPhrase(position, days, { flat: r.low === r.high })}` : ""}`,
			tone: "measured",
			gap: true,
		},
		{
			title: "AI puts the figures into plain words",
			body: "It only uses figures Ratevo has already worked out, and never adds numbers of its own.",
			carry: summary ? `“${firstSentence(summary)}”` : "The written summary will show up here once there's one for this pair.",
			tone: "ai",
		},
	];
	const CARRY = {
		rate: "border-white/40 bg-white/10 text-white",
		measured: "border-white/40 bg-white text-measured-deep",
		ai: "border-ai-line bg-ai-soft text-slate-900",
	};

	return (
		<section id="how" aria-labelledby="how-title" className="scroll-mt-4 bg-measured-deep py-20 text-white lg:py-28">
			<div className={wrap}>
				<h2 id="how-title" className="text-balance text-[clamp(1.9rem,3.6vw,3rem)] font-bold leading-[1.05] tracking-[-0.03em]">
					Where Ratevo&apos;s answers come from
				</h2>
				<p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-measured-line">
					Everything Ratevo tells you comes from figures it worked out from real daily rates. Here&apos;s {base} to{" "}
					{quote}, one step at a time.
				</p>

				<ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
					{steps.map((s, i) => (
						<Reveal as="li" key={s.title} delay={i * 120} className="relative pl-10 md:pl-0 md:pt-10">
							{i < steps.length - 1 && (
								<span
									aria-hidden="true"
									className={`absolute left-[7px] top-4 -bottom-10 border-l-2 md:-right-8 md:bottom-auto md:left-4 md:top-[7px] md:border-l-0 md:border-t-2 ${
										s.gap ? "border-dashed border-white/60" : "border-white/40"
									}`}
								/>
							)}
							<span
								aria-hidden="true"
								className="absolute left-0 top-0.5 h-4 w-4 rounded-full border-[3px] border-measured-deep bg-white ring-2 ring-white/60 md:top-0"
							/>
							<h3 className="text-[20px] font-semibold leading-snug">{s.title}</h3>
							<p className="mt-2 text-[16px] leading-relaxed text-measured-line">{s.body}</p>
							<p className={`mt-4 inline-block rounded-xl border px-3 py-2 text-[14px] font-semibold tabular-nums ${CARRY[s.tone]}`}>
								{s.carry}
							</p>
							{s.gap && (
								<p className="mt-3 flex w-fit items-center gap-2 rounded-full border border-dashed border-white/50 px-3 py-1 text-[13px] text-white">
									<span aria-hidden="true" className="h-2 w-6 rounded-sm border border-dashed border-white/70" />
									A missing day stays a gap
								</p>
							)}
						</Reveal>
					))}
				</ol>

				<p className="mt-16 max-w-[40ch] border-t border-white/25 pt-8 text-balance text-[clamp(1.35rem,2.4vw,1.9rem)] font-semibold leading-snug">
					Ratevo never moves your money, and it won&apos;t tell you to buy, sell or wait.
				</p>
			</div>
		</section>
	);
}

function Rankings({ snapshot }) {
	const { rankings } = snapshot;
	const [order, setOrder] = useState("strongest");
	const [region, setRegion] = useState("all");
	const scale = barScale(rankings.rows);
	// The same lists as the app's "Biggest gainers" and "Biggest losers".
	const rows = categoryRows(rankings.rows, { category: order === "strongest" ? "gainers" : "losers", region });
	const shown = rows.slice(0, 10);
	const chip = (active) =>
		`pressable focus-ring rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold ${
			active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-200"
		}`;
	return (
		<section id="gainers" aria-labelledby="gainers-title" className="py-20 lg:py-28">
			<div className={`${wrap} grid items-start gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16`}>
				<Reveal className="lg:sticky lg:top-8">
					<h2 id="gainers-title" className={h2}>
						See which currencies gained and which lost ground
					</h2>
					<p className={lead}>
						Pick a currency and a period, and the rankings line up all {rankings.currencyCount ?? 161} currencies
						against it, so you can see where yours stands.
					</p>
					<div className="mt-6">
						<RatesTag>
							Against {rankings.base}, over {rankings.spanDays} days
						</RatesTag>
					</div>
					<a href={SITE.rankingsPath} className={`${btnQuiet} mt-8`}>
						Open the full rankings
						<ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
					</a>
				</Reveal>
				<Reveal className="min-w-0 rounded-[20px] border border-slate-200 bg-white p-4 shadow-card sm:p-5">
					<div className="mb-4 flex flex-wrap items-end gap-3">
						<div role="group" aria-label="Order" className="flex rounded-full border border-slate-200 bg-slate-100 p-1">
							<button type="button" aria-pressed={order === "strongest"} onClick={() => setOrder("strongest")} className={chip(order === "strongest")}>
								Gainers first
							</button>
							<button type="button" aria-pressed={order === "weakest"} onClick={() => setOrder("weakest")} className={chip(order === "weakest")}>
								Losers first
							</button>
						</div>
						<Picker
							label="Region"
							showLabel
							labelClassName="text-[12px] font-semibold text-slate-600"
							value={region}
							onChange={setRegion}
							options={REGIONS.map((r) => ({ value: r.id, label: r.label }))}
							minWidth={200}
							className="min-w-[10rem]"
						/>
						<p className="ml-auto text-[13px] text-slate-600" aria-live="polite">
							Top {Math.min(10, rows.length)} of {rows.length}
						</p>
					</div>
					<RankingsTable rows={shown} scale={scale} base={rankings.base} order={order} periodWords={`${rankings.spanDays} days`} />
				</Reveal>
			</div>
		</section>
	);
}

function YourCurrencies({ snapshot }) {
	const saved = snapshot.pairs.slice(1, 4).map((p) => ({ ...p, history: { data: sliceHistory(p.history, 30, snapshot.asOf) } }));
	return (
		<section id="yours" aria-labelledby="yours-title" className="border-y border-slate-200 bg-white py-20 lg:py-28">
			<div className={`${wrap} grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16`}>
				<Reveal className="lg:order-2">
					<h2 id="yours-title" className={h2}>
						Keep the pairs you care about
					</h2>
					<p className={lead}>
						Save the pairs you check most. They&apos;ll be waiting when you come back, with today&apos;s rate,
						how they&apos;ve moved over the last 30 days and their Ratevo Trend Score.
					</p>
					<p className="mt-3 max-w-[60ch] text-[17px] leading-relaxed text-slate-600">
						Checking rates is free without an account. Sign in to save your pairs.
					</p>
					<div className="mt-6">
						<RatesTag />
					</div>
				</Reveal>
				<Reveal className="mx-auto w-full max-w-[460px] lg:order-1">
					<SavedPairsPreview saved={saved} />
				</Reveal>
			</div>
		</section>
	);
}

function ComingNext() {
	return (
		<section id="next" aria-labelledby="next-title" className="py-20 lg:py-28">
			<div className={`${wrap} grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16`}>
				<div>
					<h2 id="next-title" className={h2}>
						Coming next
					</h2>
					<p className={lead}>We haven&apos;t built these yet, and we won&apos;t promise dates until they&apos;re ready.</p>
					<a
						href={SITE.alertsPath}
						className="focus-ring mt-3 inline-flex min-h-[44px] items-center rounded text-[16px] font-semibold text-measured underline underline-offset-4"
					>
						Get one email when alerts launch
					</a>
				</div>
				<ul className="divide-y divide-slate-200 border-y border-slate-200">
					{PLANNED.map((p) => (
						<li key={p.title} className="flex items-start justify-between gap-4 py-5">
							<div className="min-w-0">
								<h3 className="text-[18px] font-semibold text-slate-900">{p.title}</h3>
								<p className="mt-1 text-[15.5px] leading-relaxed text-slate-600">{p.body}</p>
							</div>
							<span className="mt-0.5 shrink-0 rounded-full border border-possible-line bg-possible-soft px-2.5 py-1 text-[12px] font-semibold text-possible">
								Planned
							</span>
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}

function Faq() {
	return (
		<section id="faq" aria-labelledby="faq-title" className="border-t border-slate-200 bg-white py-20 lg:py-28">
			<div className={`${wrap} grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16`}>
				<div>
					<h2 id="faq-title" className={`${h2} lg:sticky lg:top-8`}>
						Questions people ask
					</h2>
				</div>
				<div className="divide-y divide-slate-200 border-y border-slate-200">
					{FAQ.map((item) => (
						<details key={item.q} className="group">
							<summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-5 text-[17.5px] font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
								<h3>{item.q}</h3>
								<ChevronDownIcon
									aria-hidden="true"
									className="h-5 w-5 shrink-0 text-slate-500 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
								/>
							</summary>
							<p className="max-w-[62ch] pb-6 text-[16px] leading-relaxed text-slate-600">{item.a}</p>
						</details>
					))}
				</div>
			</div>
		</section>
	);
}

function Closing() {
	return (
		<section id="start" aria-labelledby="start-title" className="py-20 lg:py-24">
			<div className={wrap}>
				<div className="rounded-[32px] bg-slate-900 px-6 py-14 text-center text-white sm:px-12 sm:py-20">
					<h2 id="start-title" className="mx-auto max-w-[20ch] text-balance text-[clamp(2rem,4.4vw,3.5rem)] font-bold leading-[1.02] tracking-[-0.035em]">
						See where your rate stands today.
					</h2>
					<p className="mx-auto mt-4 max-w-[46ch] text-[17px] leading-relaxed text-slate-300">
						Ratevo covers 161 currencies, with new rates once a day, explained in plain words. Checking them is free, and you don&apos;t need an account.
					</p>
					<div className="mt-8 flex flex-wrap justify-center gap-3">
						<a
							href={SITE.appPath}
							className="pressable focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-6 text-[15.5px] font-semibold text-slate-900 hover:bg-measured-soft"
						>
							Open Ratevo
							<ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
						</a>
						<a
							href={SITE.rankingsPath}
							className="pressable focus-ring inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/30 px-6 text-[15.5px] font-semibold text-white hover:bg-white/10"
						>
							Open the rankings
						</a>
					</div>
				</div>
			</div>
		</section>
	);
}

function Footer() {
	return (
		<footer className="border-t border-slate-200 bg-white">
			<div className={`${wrap} grid gap-8 py-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-start`}>
				<div>
					<a href="/" className="focus-ring inline-flex items-center gap-2 rounded-xl text-slate-900" aria-label="Ratevo home">
						<img src="/logo.svg" alt="" className="h-7 w-7" width="28" height="28" />
						<span className="text-[17px] font-bold tracking-tight">Ratevo</span>
					</a>
					<p className="mt-4 max-w-[60ch] text-[14px] leading-relaxed text-slate-600">
						Rates are daily mid-market rates for information only. Not financial advice.
					</p>
					<p className="mt-1 text-[14px] text-slate-600">
						Rates by{" "}
						<a
							href={SITE.dataSource.url}
							target="_blank"
							rel="noopener noreferrer"
							className="focus-ring rounded font-semibold text-slate-800 underline underline-offset-4 hover:text-slate-900"
						>
							ExchangeRate-API
						</a>
					</p>
				</div>
				<nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-[14.5px] font-medium">
					<a href={SITE.appPath} className="focus-ring rounded text-slate-700 underline-offset-4 hover:underline">
						Converter
					</a>
					<a href={SITE.rankingsPath} className="focus-ring rounded text-slate-700 underline-offset-4 hover:underline">
						Rankings
					</a>
					<a href="#how" className="focus-ring rounded text-slate-700 underline-offset-4 hover:underline">
						How it works
					</a>
					<a href="#faq" className="focus-ring rounded text-slate-700 underline-offset-4 hover:underline">
						Questions
					</a>
				</nav>
			</div>
		</footer>
	);
}

export default function LandingPage({ snapshot: fixed }) {
	// A snapshot passed in (tests) is shown as it is. Otherwise the stored one is
	// shown first and replaced when a newer day has been saved.
	const snapshot = useLatestSnapshot(fixed ?? SNAPSHOT, !fixed);
	const reducer = useMemo(() => selectionReducer(snapshot.pairs.map(pairKey)), [snapshot]);
	const [selection, dispatch] = useReducer(reducer, snapshot, initialSelection);
	const pair = snapshot.pairs.find((p) => pairKey(p) === selection.shown) ?? snapshot.pairs[0];
	const summary = usePairInsight(snapshot, pair);
	return (
		<div className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-ai-soft selection:text-measured-deep">
			<a
				href="#main"
				className="focus-ring sr-only z-50 rounded-full bg-white px-4 py-2 shadow-raised focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
			>
				Skip to content
			</a>
			<Header />
			<main id="main">
				<Hero snapshot={snapshot} selection={selection} dispatch={dispatch} summary={summary} />
				<GlobeSection snapshot={snapshot} selection={selection} dispatch={dispatch} />
				<ScoreSection pair={pair} />
				<HowItWorks pair={pair} insight={summary.insight} />
				<Rankings snapshot={snapshot} />
				<YourCurrencies snapshot={snapshot} />
				<ComingNext />
				<Faq />
				<Closing />
			</main>
			<Footer />
		</div>
	);
}
