import { useEffect, useState } from "react";
import { FieldLabel, InfoTip, RegisterPill } from "../analytics/primitives";
import RangeExtremes from "../analytics/RangeExtremes";
import { RangeTrack, ScoreGauge } from "../analytics/IntelligenceCard";
import CurrencyFlag from "../../components/CurrencyFlag";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { fmtRate } from "../../services/rateFormat";
import { formatDate } from "../../services/dateFormat";
import { compactPct } from "../../services/compactPct";
import {
	moveSentence,
	notReadyYet,
	rangePositionPhrase,
	risingDaysSentence,
	SCORE_NOT_READY,
	scoreBandName,
	scoreDefinition,
	scoreFactor,
	summarySentence,
	trendArrow,
	trendHeadline,
	typicalDayMove,
	volatilityName,
	windowPhrase,
} from "../../services/plainLanguage";

/**
 * The pair view: one place for each fact.
 *
 *   PairHero     the rate, what it means in a sentence, the score at a glance,
 *                where today sits in the month, and the converter beside it.
 *   FullPicture  everything Ratevo measures for the pair: the score and its
 *                parts, direction, momentum, swings, and where today sits.
 *
 * Both read the one analytics response the page already fetched, so the
 * numbers can't disagree with the chart or the AI summary.
 */

const BAND_DOT = {
	positive: "bg-direction-up",
	balanced: "bg-measured",
	negative: "bg-direction-down",
};

function bandKey(analytics) {
	const raw = String(analytics?.scoreDetail?.band || analytics?.scoreBand || "").toLowerCase();
	return BAND_DOT[raw] ? raw : "balanced";
}

function useRevealOnChange(dep) {
	const reducedMotion = usePrefersReducedMotion();
	const [revealed, setRevealed] = useState(reducedMotion);
	useEffect(() => {
		if (reducedMotion) {
			setRevealed(true);
			return undefined;
		}
		setRevealed(false);
		const frame = requestAnimationFrame(() => setRevealed(true));
		return () => cancelAnimationFrame(frame);
	}, [reducedMotion, dep]);
	return { revealed, reducedMotion };
}

function rangeOf(analytics) {
	const range = analytics?.range ?? null;
	const position =
		range && Number.isFinite(range.position)
			? range.position
			: range && Number.isFinite(range.positionPct)
				? range.positionPct / 100
				: null;
	return { range, position, days: range?.days ?? analytics?.period ?? 30 };
}

/* ------------------------------------------------------------------ hero -- */

const WINDOWS = [
	[1, "1 day"],
	[7, "7 days"],
	[14, "14 days"],
	[30, "30 days"],
	[90, "90 days"],
	[180, "6 months"],
	[365, "1 year"],
];

/**
 * Every window the engine measures, in one row: how 1 base has moved against
 * the quote over each. The engine returns all seven on every request, so this
 * costs nothing and is the only place the 14-day change appears.
 */
// Same threshold the rankings use to flag a move as extraordinary.
const EXTREME_MOVE_PCT = 50;

function EveryWindow({ change, base, quote }) {
	if (!change) return null;
	const items = WINDOWS.filter(([days]) => Number.isFinite(change[days]));
	if (items.length === 0) return null;
	// Normal moves fit seven across; four-digit moves get wider tiles and wrap instead of being cut off.
	const wide = items.some(([days]) => Math.abs(change[days]) >= 100);
	return (
		<div>
			<FieldLabel>
				How 1 {base} has moved against {quote}
			</FieldLabel>
			<ul
				className={`mt-2 grid gap-1.5 ${
					wide ? "grid-cols-[repeat(auto-fill,minmax(84px,1fr))]" : "grid-cols-4 sm:grid-cols-7"
				}`}
			>
				{items.map(([days, label]) => {
					const v = change[days];
					const up = v > 0;
					const down = v < 0;
					return (
						<li
							key={days}
							className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-slate-50/70 px-2 py-2"
							aria-label={`${label}: ${up ? "up" : down ? "down" : "no change"} ${compactPct(v)}`}
						>
							<span aria-hidden="true" className="whitespace-nowrap text-[11px] text-slate-600">
								{label}
							</span>
							<span
								aria-hidden="true"
								className={`num whitespace-nowrap text-[13px] font-semibold tabular-nums ${
									up ? "text-direction-up" : down ? "text-direction-down" : "text-slate-600"
								}`}
							>
								{up ? "↑" : down ? "↓" : ""}{compactPct(v)}
							</span>
						</li>
					);
				})}
			</ul>
			{items.some(([days]) => Math.abs(change[days]) >= EXTREME_MOVE_PCT) && (
				<p className="mt-2 text-[12.5px] leading-snug text-possible">
					Moves this large usually come from very high inflation or a currency being redenominated, not
					ordinary trading.
				</p>
			)}
		</div>
	);
}

export function PairHero({ analytics, base, quote, isLoading, children, rateHeading: RateHeading = "h1" }) {
	const { range, position, days } = rangeOf(analytics);
	const rate = analytics?.currentRate;
	const hasRate = Number.isFinite(rate);
	// The date the rate belongs to, which is not the same as when we last
	// checked for new rates. Labelled "rate for", and flagged when it is older
	// than yesterday (provenance.freshness, docs/methodology.md).
	const asOf = analytics?.coverage?.last ? formatDate(analytics.coverage.last) : null;
	const stale = analytics?.provenance?.freshness?.stale === true;
	const rateNote = analytics?.provenance?.rateType?.note;
	const feed = analytics?.provenance?.feed;
	const summary = analytics && base && quote ? summarySentence(analytics, base, quote) : null;
	const score = analytics?.score;
	const hasScore = Number.isFinite(score);
	const band = scoreBandName(analytics?.scoreDetail?.band) || analytics?.scoreBand;
	const { revealed, reducedMotion } = useRevealOnChange(`${base}-${quote}-${position}`);

	return (
		<section
			aria-labelledby="pair-rate"
			className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-raised"
		>
			<div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(360px,440px)]">
				<div className="flex min-w-0 flex-col px-5 pb-6 pt-5 sm:px-7 sm:pt-6">
					<p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-slate-500">
						<span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
							<CurrencyFlag code={base} />
							{base}
						</span>
						<span aria-hidden="true" className="text-slate-400">→</span>
						<span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
							<CurrencyFlag code={quote} />
							{quote}
						</span>
						<span aria-hidden="true">·</span>
						<span>
							mid-market rate
							<InfoTip label="the mid-market rate">
								The midpoint between what banks pay for a currency and what they sell it for.
								Banks and money transfer services usually give you less than this.
								{rateNote ? ` ${rateNote}` : ""}
								{feed ? ` Source: ${feed}.` : ""}
							</InfoTip>
						</span>
						{asOf && (
							<>
								<span aria-hidden="true">·</span>
								<span data-rate-date>rate for {asOf}</span>
								{stale && (
									<span
										className="rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800"
										data-stale
									>
										No newer rate yet
									</span>
								)}
							</>
						)}
					</p>

					{/* The app's page heading. A page that already has its own h1 (the
					    landing page) passes rateHeading="h2". */}
					<RateHeading id="pair-rate" className="num mt-2 tabular-nums text-slate-900">
						<span className="text-[15px] font-medium text-slate-600 sm:text-[16px]">1 {base} = </span>
						{isLoading && !hasRate ? (
							<span className="inline-block h-8 w-40 animate-pulse rounded-xl bg-slate-100 align-middle" />
						) : (
							<span
								key={`${base}-${quote}-${rate}`}
								className="rv-rise text-[30px] font-bold leading-none tracking-[-0.02em] sm:text-[34px]"
							>
								{hasRate ? fmtRate(rate) : "—"}
							</span>
						)}
						<span className="text-[15px] font-medium text-slate-600 sm:text-[16px]"> {quote}</span>
					</RateHeading>

					{summary && <p className="mt-2.5 max-w-[62ch] text-[14.5px] leading-relaxed text-slate-700">{summary}</p>}

					{hasScore ? (
						<a
							href="#full-picture"
							className="pressable focus-ring mt-4 inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap rounded-full border border-measured-line bg-measured-soft px-3 text-[13px] text-measured-deep hover:bg-[#e1e8fb]"
						>
							<span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${BAND_DOT[bandKey(analytics)]}`} />
							Ratevo Trend Score <b className="num text-[14px] tabular-nums">{score}</b>/100 · {band}
							<span className="hidden text-slate-600 sm:inline">· see the full picture</span>
						</a>
					) : null}

					<div className="mt-6">
						<FieldLabel>
							Where today sits · {windowPhrase(days)}
							<InfoTip label="where today sits">
								The lowest and highest rate recorded in the {windowPhrase(days)}, and where today’s rate
								sits between them.
							</InfoTip>
						</FieldLabel>
						{range && position !== null ? (
							<>
								<p className="mt-1.5 text-[14px] font-semibold text-slate-900">
									{rangePositionPhrase(position, days)}
								</p>
								<RangeTrack
									positionPct={position * 100}
									rate={rate}
									revealed={revealed}
									reducedMotion={reducedMotion}
								/>
								<RangeExtremes range={range} coverageWindow={analytics?.coverage?.window} />
							</>
						) : (
							<p className="mt-1.5 text-[13.5px] text-slate-600">
								{isLoading ? "Checking the range…" : notReadyYet(days, analytics?.coverage?.available)}
							</p>
						)}
					</div>

					{/* Pinned to the bottom so the column lines up with the converter beside it. */}
					<div className="mt-6 xl:mt-auto xl:pt-6">
						<EveryWindow change={analytics?.change} base={base} quote={quote} />
					</div>
				</div>

				<div className="min-w-0 border-t border-slate-200 bg-slate-50/60 px-3 py-5 sm:px-7 xl:border-l xl:border-t-0">
					{children}
				</div>
			</div>
		</section>
	);
}

/* ---------------------------------------------------------- full picture -- */

const MOMENTUM = {
	strong: "Speeding up",
	moderate: "Steady pace",
	weak: "Slowing down",
};

function Tile({ label, info, value, detail, missing }) {
	return (
		<div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
			<FieldLabel>
				{label}
				{info && <InfoTip label={label.toLowerCase()}>{info}</InfoTip>}
			</FieldLabel>
			{value ? (
				<>
					<p className="mt-1.5 text-[15px] font-semibold leading-snug text-slate-900">{value}</p>
					{detail && <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">{detail}</p>}
				</>
			) : (
				<>
					<p className="mt-1.5 text-[17px] font-semibold text-slate-400">—</p>
					<p className="mt-1.5 text-[13.5px] leading-snug text-slate-600">{missing}</p>
				</>
			)}
		</div>
	);
}

export function FullPicture({ analytics, base, quote }) {
	if (!analytics) return null;

	const { range, position, days } = rangeOf(analytics);
	const rate = analytics.currentRate;
	const notEnough = notReadyYet(days, analytics.coverage?.available);

	const arrow = trendArrow(analytics.trend);
	const trendHead = trendHeadline(analytics.trend, base, quote);
	const trendDetail = [
		moveSentence(analytics.move, analytics.changePct, base, quote, days),
		risingDaysSentence(analytics.dayCounts),
	]
		.filter(Boolean)
		.join(" ");

	const momentum = MOMENTUM[analytics.momentum] ?? null;
	const momentumDetail = scoreFactor({ key: "momentum" }, analytics, base, quote)?.status ?? null;

	const swings = volatilityName(analytics.volatility);
	const yearly = Number.isFinite(analytics.annualisedVolPct)
		? ` Over a year that adds up to about ${analytics.annualisedVolPct.toFixed(0)}%.`
		: "";
	const swingDetail = `${typicalDayMove(analytics.typicalDailyMovePct, rate, base, quote) || ""}${yearly}`.trim();

	const fromHigh = range?.fromHighPct;
	const fromLow = range?.fromLowPct;
	const sitsDetail =
		Number.isFinite(fromHigh) && Number.isFinite(fromLow)
			? `${fromHigh.toFixed(1)}% below the ${days}-day high and ${fromLow.toFixed(1)}% above the low.`
			: null;

	return (
		<section
			id="full-picture"
			aria-labelledby="full-picture-title"
			className="scroll-mt-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-card sm:p-7"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-2">
				<h2 id="full-picture-title" className="text-[20px] font-bold tracking-tight text-slate-900">
					The full picture
				</h2>
				<p className="text-[13.5px] text-slate-600">
					Everything Ratevo measures for {base} → {quote}, {windowPhrase(days)}
				</p>
			</div>

			<div className="mt-5 grid gap-4">
				{/* The four measures behind it. */}
				<div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
					<Tile
						label="Direction"
						info={`Whether 1 ${base} has been buying more or less ${quote} over the period, and how consistently. A day counts as rising when the rate ended higher than the day before.`}
						value={
							trendHead ? (
								<>
									{arrow && (
										<span aria-hidden="true" className="mr-1">
											{arrow}
										</span>
									)}
									{trendHead}
								</>
							) : null
						}
						detail={trendDetail || null}
						missing={notEnough}
					/>
					<Tile
						label="Momentum"
						info="Whether the most recent moves are bigger or smaller than earlier in the period."
						value={momentum}
						detail={momentumDetail}
						missing={notEnough}
					/>
					<Tile
						label="How much it moves"
						info="How big the rate's day-to-day changes usually are. Bigger swings mean the rate you get could be quite different tomorrow."
						value={swings ? `${swings}` : null}
						detail={swingDetail || null}
						missing={notEnough}
					/>
					<Tile
						label="Where today sits"
						info={`Where today's rate sits between the lowest and highest rate of the ${windowPhrase(days)}.`}
						value={range && position !== null ? rangePositionPhrase(position, days) : null}
						detail={sitsDetail}
						missing={notEnough}
					/>
				</div>
				{/* The score and what it's made of. */}
				<ScoreBreakdown analytics={analytics} base={base} quote={quote} />

			</div>
		</section>
	);
}

/**
 * The Ratevo Trend Score, its four parts and how it is calculated. Part of the full
 * picture in the app; the landing page shows it on its own.
 */
export function ScoreBreakdown({ analytics, base, quote }) {
	const [showMethod, setShowMethod] = useState(false);
	if (!analytics) return null;
	const { days } = rangeOf(analytics);
	const score = analytics.score;
	const scoreMissing = !Number.isFinite(score);
	const detail = analytics.scoreDetail;
	const components = detail?.components || [];
	const band = scoreBandName(detail?.band) || analytics.scoreBand;

	return (
		<div className="min-w-0 rounded-2xl border border-slate-200 p-5 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-8">
			<FieldLabel className="lg:col-start-1">Ratevo Trend Score</FieldLabel>
			{scoreMissing ? (
				<div className="mt-2">
					<RegisterPill kind="possible">Not ready yet</RegisterPill>
					<p className="mt-2 text-[14px] leading-snug text-possible">{SCORE_NOT_READY}</p>
				</div>
			) : (
				<>
					<div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3 lg:col-start-1 lg:row-start-2 lg:self-start">
						<ScoreGauge score={score} band={band} size={136} />
						<div className="min-w-0 flex-1 basis-[12rem]">
							<p className="text-[15px] font-semibold text-slate-900">
								{score} / 100 <span className="text-slate-400">·</span>{" "}
								<span className="text-measured">{band}</span>
							</p>
							<p className="mt-1 text-[14px] leading-relaxed text-slate-600">
								{scoreDefinition(base, quote, days)}
							</p>
						</div>
					</div>

					{components.length > 0 && (
						<div className="mt-5 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0">
							<h3 className="text-[14px] font-semibold text-slate-900">What makes up this score</h3>
							<ul className="mt-2 divide-y divide-dashed divide-slate-200">
								{components.map((c) => {
									const f = scoreFactor(c, analytics, base, quote);
									const weight = Number.isFinite(c.weight) ? `${Math.round(c.weight * 100)}%` : null;
									return (
										<li key={c.key} className="py-2.5" data-factor={c.key}>
											<div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_32px] items-center gap-3">
												<span className="min-w-0 text-[13px] font-semibold text-slate-700">
													{f.name}
													{weight && <span className="ml-1.5 font-normal text-slate-500">{weight}</span>}
												</span>
												<span className="block h-2 overflow-hidden rounded-full bg-slate-100">
													<span
														className={`block h-full rounded-full transition-[width] duration-700 ease-out ${
															c.key === "stability" && (c.steadiness ?? c.value) < 50 ? "bg-possible" : "bg-measured"
														}`}
														style={{ width: `${c.value}%` }}
													/>
												</span>
												<span className="num text-right text-[13px] font-bold tabular-nums text-slate-900">
													{c.value}
												</span>
											</div>
											{f.status && <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{f.status}</p>}
										</li>
									);
								})}
							</ul>
							<button
								type="button"
								onClick={() => setShowMethod((v) => !v)}
								aria-expanded={showMethod}
								className="pressable focus-ring mt-2 rounded-lg py-1 text-[13px] font-semibold text-measured underline underline-offset-2"
							>
								{showMethod ? "Hide how we calculate the score" : "How we calculate the score"}
							</button>
							{showMethod && (
								<div className="mt-2 text-[13px] leading-relaxed text-slate-600">
									<div className="num rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-slate-700">
										score = 0.30·how far it moved + 0.25·speeding up or slowing down + 0.25·direction +
										0.20·steadiness
									</div>
									<p className="mt-2">
										Each part is scored from 0 to 100 using the figures on this page for the{" "}
										{windowPhrase(days)}, then combined with these fixed weights. The method is version{" "}
										{detail?.version || "1.0.0"}, so the same rates always give the same score. Every part reads 50 when the rate has no clear direction, and leans up or down with the way it moved.
									</p>
								</div>
							)}
						</div>
					)}
					<p className="mt-3 text-[12.5px] text-slate-500 lg:col-start-1 lg:row-start-3">
						Describes past movement only. Not a buy, sell or hold rating, and not a forecast.
					</p>
				</>
			)}
		</div>
	);
}
