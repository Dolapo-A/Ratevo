import { useMemo, useReducer, useState } from "react";
import { ArrowRightIcon, ArrowsRightLeftIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import CurrencyFlag from "../components/CurrencyFlag";
import { ScoreBreakdown } from "../features/today/PairView";
import { RankingsTable } from "../features/rankings/CurrencyRankings";
import { barScale, viewRows } from "../features/rankings/rankingView";
import { REGIONS } from "../config/currencyRegions";
import { fmtRate } from "../services/rateFormat";
import { rangePositionPhrase } from "../services/plainLanguage";
import { COMMON_CURRENCIES, FAQ, PLANNED } from "./content";
import { SITE } from "./site";
import { SNAPSHOT, asOfDate, pairKey, sliceHistory } from "./snapshot";
import { initialSelection, selectionReducer } from "./selection";
import { AsOfTag, PairName, SavedPairsPreview } from "./fragments";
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
 * figures (snapshot.js) rather than live requests, and labelled with its date.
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

/**
 * The working action: pick two currencies and land on that pair in the app.
 * Picking also moves the dashboard and the globe to that pair. Without
 * JavaScript the form still submits to /app/.
 */
function CheckPair({ selection, dispatch }) {
	const { base: from, quote: to } = selection;
	const codes = COMMON_CURRENCIES.map(([c]) => c);
	const options = (current) =>
		codes.includes(current) ? COMMON_CURRENCIES : [[current, current], ...COMMON_CURRENCIES];

	function onSubmit(event) {
		event.preventDefault();
		window.location.assign(`${SITE.appPath}#/pair/${from}-${to}`);
	}

	const select =
		"focus-ring w-full appearance-none rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-9 text-[16px] font-semibold text-slate-900 hover:border-slate-400";

	const field = (label, value, type) => (
		<label className="block min-w-0 text-left">
			<span className="mb-1.5 block text-[13px] font-semibold text-slate-700">{label}</span>
			<span className="relative block">
				<span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
					<CurrencyFlag code={value} className="h-[15px] w-5 rounded-[2px]" />
				</span>
				<select className={select} value={value} onChange={(e) => dispatch({ type, code: e.target.value })} name={type === "setBase" ? "from" : "to"}>
					{options(value).map(([code, name]) => (
						<option key={code} value={code}>
							{code} · {name}
						</option>
					))}
				</select>
				<ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
			</span>
		</label>
	);

	return (
		<form
			id="check"
			action={SITE.appPath}
			method="get"
			onSubmit={onSubmit}
			aria-labelledby="check-title"
			className="mx-auto mt-8 w-full max-w-[880px] rounded-[24px] border border-slate-200 bg-white p-4 text-left shadow-card sm:p-5"
		>
			<h2 id="check-title" className="text-[15px] font-semibold tracking-tight text-slate-900">
				Check a pair
			</h2>
			<div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] sm:items-end">
				{field("From", from, "setBase")}
				<button
					type="button"
					onClick={() => dispatch({ type: "swap" })}
					aria-label={`Swap ${from} and ${to}`}
					className="pressable focus-ring mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
				>
					<ArrowsRightLeftIcon aria-hidden="true" className="h-5 w-5" />
				</button>
				{field("To", to, "setQuote")}
				<button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
					See where it stands
					<ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
				</button>
			</div>
		</form>
	);
}

function Hero({ snapshot, selection, dispatch }) {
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
					Ratevo converts between 161 currencies and tells you, in plain words, where today&apos;s rate stands.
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
				<CheckPair selection={selection} dispatch={dispatch} />
			</div>
			<div className="mx-auto w-full max-w-[1360px] px-3 pb-20 sm:px-6 lg:px-8 lg:pb-28">
				<Dashboard snapshot={snapshot} selection={selection} dispatch={dispatch} />
			</div>
		</section>
	);
}

function ScoreSection({ snapshot, pair }) {
	const { analytics, base, quote } = pair;
	return (
		<section id="questions" aria-labelledby="questions-title" className="border-t border-slate-200 bg-white py-20 lg:py-28">
			<div className={wrap}>
				<Reveal className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
					<h2 id="questions-title" className={`${h2} max-w-[16ch]`}>
						One number for how a pair has moved
					</h2>
					<p className="max-w-[56ch] text-pretty text-[17px] leading-relaxed text-slate-600">
						The Ratevo Trend Score sums up a pair&apos;s last 30 days from 0 to 100: how far it moved, whether it is
						speeding up or slowing down, which way it is heading and how steady it has been. Every part is
						shown, so you can see what drives it. Here is {base} to {quote}, exactly as the app shows it.
					</p>
				</Reveal>
				<div className="mt-10">
					<AsOfTag asOf={snapshot.asOf}>
						<PairName base={base} quote={quote} />
					</AsOfTag>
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

function HowItWorks({ snapshot, pair }) {
	const { analytics, insight, base, quote } = pair;
	const r = analytics.range;
	const days = r?.days ?? analytics.period;
	const position = Number.isFinite(r?.position) ? r.position : null;
	const summary = insight?.insight?.summary;
	const steps = [
		{
			title: "Once a day, Ratevo records the rate",
			body: "It stores the mid-market rate for every currency, building a history of daily rates to compare against.",
			carry: `1 ${base} = ${fmtRate(analytics.currentRate)} ${quote}, recorded ${asOfDate(snapshot.asOf)}`,
			tone: "rate",
		},
		{
			title: "It works out every figure itself",
			body: "The range, direction, usual movement, unusual days and the score are calculated by Ratevo. When a day is missing, it says so.",
			carry: `Low ${fmtRate(r.low)}, high ${fmtRate(r.high)}${position !== null ? `: ${rangePositionPhrase(position, days)}` : ""}`,
			tone: "measured",
			gap: true,
		},
		{
			title: "AI puts those figures into plain words",
			body: "Only figures Ratevo has already measured. The AI never adds numbers of its own.",
			carry: summary ? `“${firstSentence(summary)}”` : "The written summary appears here when one is ready for this pair.",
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
					Measured first. Explained second.
				</h2>
				<p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-measured-line">
					Every answer starts as a figure Ratevo calculated from real daily rates. Words come after, and only
					from those figures. Here is {base} to {quote}, one step at a time.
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
									Missing day: shown, not filled in
								</p>
							)}
						</Reveal>
					))}
				</ol>

				<p className="mt-16 max-w-[40ch] border-t border-white/25 pt-8 text-balance text-[clamp(1.35rem,2.4vw,1.9rem)] font-semibold leading-snug">
					Ratevo never moves your money, and never tells you to buy, sell or wait.
				</p>
			</div>
		</section>
	);
}

function Rankings({ snapshot }) {
	const { rankings, asOf } = snapshot;
	const [order, setOrder] = useState("strongest");
	const [region, setRegion] = useState("all");
	const scale = barScale(rankings.rows);
	const rows = viewRows(rankings.rows, { order, region });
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
						The rankings line up all {rankings.currencyCount ?? 161} currencies against the one you choose,
						over the period you choose, so you can see where yours stands among the rest.
					</p>
					<div className="mt-6">
						<AsOfTag asOf={asOf}>
							Against {rankings.base}, over {rankings.spanDays} days
						</AsOfTag>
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
						<label className="flex flex-col gap-1 text-[12px] font-semibold text-slate-600">
							Region
							<select
								value={region}
								onChange={(e) => setRegion(e.target.value)}
								className="focus-ring rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[14px] font-semibold text-slate-800"
							>
								{REGIONS.map((r) => (
									<option key={r.id} value={r.id}>
										{r.label}
									</option>
								))}
							</select>
						</label>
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
						Save the pairs you check most. Each time you come back they are waiting, with today&apos;s rate,
						how they moved over the last 30 days and their Ratevo Trend Score.
					</p>
					<p className="mt-3 max-w-[60ch] text-[17px] leading-relaxed text-slate-600">
						They are kept on your device. No account, no sign-up.
					</p>
					<div className="mt-6">
						<AsOfTag asOf={snapshot.asOf} />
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
					<p className={lead}>These are planned, not built yet. No dates until they are ready.</p>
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
						161 currencies, measured once a day and explained in plain words. Free, with no account.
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

export default function LandingPage({ snapshot = SNAPSHOT }) {
	const reducer = useMemo(() => selectionReducer(snapshot.pairs.map(pairKey)), [snapshot]);
	const [selection, dispatch] = useReducer(reducer, snapshot, initialSelection);
	const pair = snapshot.pairs.find((p) => pairKey(p) === selection.shown) ?? snapshot.pairs[0];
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
				<Hero snapshot={snapshot} selection={selection} dispatch={dispatch} />
				<GlobeSection snapshot={snapshot} selection={selection} dispatch={dispatch} />
				<ScoreSection snapshot={snapshot} pair={pair} />
				<HowItWorks snapshot={snapshot} pair={pair} />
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
