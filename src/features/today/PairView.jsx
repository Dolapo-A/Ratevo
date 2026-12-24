import { useEffect, useState } from "react";
import { ArrowTrendingDownIcon, ArrowTrendingUpIcon, MinusIcon } from "@heroicons/react/24/outline";
import { FieldLabel, InfoTip, RegisterPill } from "../analytics/primitives";
import RangeExtremes from "../analytics/RangeExtremes";
import ScoreParts from "../analytics/ScoreParts";
import { RangeTrack, ScoreGauge } from "../analytics/IntelligenceCard";
import CurrencyFlag from "../../components/CurrencyFlag";
import { SkeletonBlock } from "../../components/Skeleton";
import { SectionFailed } from "./PairMessage";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { fmtRate } from "../../services/rateFormat";
import { formatDate } from "../../services/dateFormat";
import { compactPct } from "../../services/compactPct";
import { pctSign } from "../../services/percentFormat";
import {
	momentumSentence,
	moveDirection,
	moveSentence,
	notReadyYet,
	pastYearSentence,
	rangePositionPhrase,
	risingDaysSentence,
	SCORE_NOT_READY,
	scoreBandName,
	scoreDefinition,
	summarySentence,
	trendArrow,
	trendHeadline,
	typicalDayMove,
	volatilityName,
	windowPhrase,
} from "../../services/plainLanguage";
import { HIGH_INFLATION_RULE, pastYearMove } from "../../services/highInflation";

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
					const up = pctSign(v) > 0;
					const down = pctSign(v) < 0;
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
					Ordinary trading rarely moves a rate this much. It&apos;s usually very high inflation, or a currency
					being redenominated (reissued with fewer zeros).
				</p>
			)}
		</div>
	);
}

/** The move over the selected window, with its direction as an icon, words and colour. */
function MoveLine({ analytics, base, quote, days }) {
	const sentence = moveSentence(analytics?.move, analytics?.changePct, base, quote, days);
	if (!sentence) return null;
	// From the same rounding as the sentence, so a change too small to print has a
	// neutral icon and colour as well as neutral words.
	const direction = moveDirection(analytics?.move, analytics?.changePct);
	const up = direction > 0;
	const down = direction < 0;
	const Icon = up ? ArrowTrendingUpIcon : down ? ArrowTrendingDownIcon : MinusIcon;
	return (
		<p
			data-move-line
			className={`num mt-3 flex items-start gap-2 text-[14.5px] font-semibold leading-snug tabular-nums ${
				up ? "text-direction-up" : down ? "text-direction-down" : "text-slate-700"
			}`}
		>
			<span
				aria-hidden="true"
				className={`mt-[-1px] grid h-6 w-6 shrink-0 place-items-center rounded-full ${
					up ? "bg-direction-upSoft" : down ? "bg-direction-downSoft" : "bg-slate-100"
				}`}
			>
				<Icon className="h-4 w-4" />
			</span>
			<span>{sentence}</span>
		</p>
	);
}

/** The move, the sentence and the score button, while they load. */
function StorySkeleton({ isSlow }) {
	return (
		<div data-story-skeleton>
			<div aria-hidden="true">
				<div className="mt-3 flex h-10 items-start gap-2 sm:h-6">
					<SkeletonBlock className="h-6 w-6 shrink-0" rounded="rounded-full" />
					<SkeletonBlock className="mt-0.5 h-4 w-4/5" />
				</div>
				<div className="mt-2 h-[72px] space-y-2 pt-1">
					<SkeletonBlock className="h-3.5 w-full" />
					<SkeletonBlock className="h-3.5 w-11/12" />
					{!isSlow && <SkeletonBlock className="h-3.5 w-2/3" />}
				</div>
			</div>
			{/* Takes the last line's place, so nothing moves when it appears. */}
			{isSlow && <p className="-mt-6 h-6 text-[14px] font-medium leading-6 text-slate-600">Still loading…</p>}
			<SkeletonBlock className="mt-4 h-9 w-64 max-w-full" rounded="rounded-full" />
		</div>
	);
}

/** From this window up, a high-inflation pair also states its past year. */
const LONG_WINDOW_DAYS = 90;

/**
 * "NGN has lost 18.0% against USD over the past year.", for pairs with a
 * high-inflation currency on 90D, 6M and 1Y. Always the measured year, so it
 * reads the same on all three.
 */
function PastYearLine({ analytics, base, quote }) {
	// The window asked for: the measured span can be a day short when a rate is missing.
	if (!(analytics?.period >= LONG_WINDOW_DAYS)) return null;
	const move = pastYearMove(base, quote, analytics?.change?.[365]);
	const sentence = pastYearSentence(move);
	if (!sentence) return null;
	return (
		<p data-past-year className="num mt-2 text-[14.5px] leading-snug tabular-nums text-slate-700">
			{sentence}
			<InfoTip label="the past-year change">
				{move.code} is a high-inflation currency. {HIGH_INFLATION_RULE}
				{move.code === quote
					? ` This is the change in what 1 ${quote} buys, so it isn't the same as the change in 1 ${base}: if ${base} rises 25%, ${quote} loses 20%.`
					: ""}
			</InfoTip>
		</p>
	);
}

/**
 * The executive summary at the top of the pair view (backlog items 8 and 16).
 *
 * It answers "what is the rate and what is happening?" and nothing more: the
 * rate, the move over the selected window, one line of interpretation, where
 * today sits in the range, and the score as a link to its breakdown. Each
 * window's change, the score's parts and the method live further down, so this
 * card and the full picture never restate each other.
 *
 * `children` is an optional side panel (the landing page puts its rankings
 * strip there). `onOpenDetail` lets the app switch to the section that holds
 * the full picture before following the link, which a plain anchor can't.
 * `onTurn` adds a button that quotes the pair the other way round.
 *
 * Without analytics the card says which of three things is true: they are still
 * loading (placeholders), they wouldn't load (`onRetry` given), or the pair has no
 * past rates. `currentRate` keeps the rate itself on screen in the last two.
 */
export function PairHero({
	analytics,
	base,
	quote,
	isLoading,
	isSlow = false,
	currentRate = null,
	failed = false,
	onRetry,
	children,
	rateHeading: RateHeading = "h1",
	onOpenDetail,
	onTurn,
	// false hides the "rate for <date>" label and the range's dates, for stored
	// figures (the landing page) where a date would only show how old they are.
	showDates = true,
}) {
	const { range, position, days } = rangeOf(analytics);
	const rate = analytics?.currentRate ?? currentRate;
	const hasRate = Number.isFinite(rate);
	// The date the rate belongs to, which is not the same as when we last
	// checked for new rates. Labelled "rate for", and flagged when it is older
	// than yesterday (provenance.freshness, docs/methodology.md).
	const asOf = analytics?.coverage?.last ? formatDate(analytics.coverage.last) : null;
	const stale = analytics?.provenance?.freshness?.stale === true;
	const rateNote = analytics?.provenance?.rateType?.note;
	const feed = analytics?.provenance?.feed;
	const interpretation =
		analytics && base && quote ? summarySentence(analytics, base, quote, { withRange: false }) : null;
	const score = analytics?.score;
	const hasScore = Number.isFinite(score);
	const band = scoreBandName(analytics?.scoreDetail?.band) || analytics?.scoreBand;
	const { revealed, reducedMotion } = useRevealOnChange(`${base}-${quote}-${position}`);

	const openDetail = (e) => {
		if (!onOpenDetail) return;
		e.preventDefault();
		onOpenDetail("full-picture");
	};

	const story = (
		<div className="min-w-0">
			{/* The app's page heading. A page that already has its own h1 (the
			    landing page) passes rateHeading="h2". */}
			<RateHeading id="pair-rate" className="num tabular-nums text-slate-900">
				<span className="text-[15px] font-medium text-slate-600 sm:text-[16px]">1 {base} = </span>
				{isLoading && !hasRate ? (
					<span aria-hidden="true" className="skeleton inline-block h-[34px] w-44 rounded-xl align-middle sm:h-10" />
				) : (
					<span
						key={`${base}-${quote}-${rate}`}
						className="rv-rise text-[34px] font-bold leading-none tracking-[-0.025em] sm:text-[40px]"
					>
						{hasRate ? fmtRate(rate) : "—"}
					</span>
				)}
				<span className="text-[15px] font-medium text-slate-600 sm:text-[16px]"> {quote}</span>
			</RateHeading>

			{isLoading && !analytics && <StorySkeleton isSlow={isSlow} />}
			{analytics && !Number.isFinite(analytics.changePct) && (
				<p data-short-history className="mt-3 text-[14.5px] leading-snug text-slate-700">
					{notReadyYet(analytics.period, analytics.coverage?.available)}
				</p>
			)}
			<MoveLine analytics={analytics} base={base} quote={quote} days={days} />
			<PastYearLine analytics={analytics} base={base} quote={quote} />

			{interpretation && (
				<p className="mt-2 max-w-[60ch] text-[14.5px] leading-relaxed text-slate-700" data-interpretation>
					{interpretation}
				</p>
			)}

			{hasScore ? (
				<a
					href="#full-picture"
					onClick={openDetail}
					className="pressable focus-ring mt-4 inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap rounded-full border border-measured-line bg-measured-soft px-3 text-[13px] text-measured-deep hover:bg-[#e1e8fb]"
				>
					<span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${BAND_DOT[bandKey(analytics)]}`} />
					Ratevo Trend Score <b className="num text-[14px] tabular-nums">{score}</b>/100 · {band}
					<span className="hero-more hidden text-slate-600 sm:inline">· see what’s behind it</span>
				</a>
			) : null}
		</div>
	);

	const where = (
		<div className="min-w-0" data-where-today>
			<FieldLabel>
				Where today sits · {windowPhrase(days)}
				<InfoTip label="where today sits">
					The lowest and highest rate recorded in the {windowPhrase(days)}, and where today’s rate sits
					between them.
				</InfoTip>
			</FieldLabel>
			{range && position !== null ? (
				<>
					<p className="mt-1.5 text-[14px] font-semibold text-slate-900">{rangePositionPhrase(position, days)}</p>
					<RangeTrack positionPct={position * 100} rate={rate} revealed={revealed} reducedMotion={reducedMotion} />
					<RangeExtremes range={range} rate={rate} coverageWindow={analytics?.coverage?.window} showDates={showDates} />
				</>
			) : isLoading ? (
				<div aria-hidden="true" data-range-skeleton>
					<SkeletonBlock className="mt-1.5 h-[21px] w-3/5" />
					<SkeletonBlock className="mt-5 h-1 w-full" rounded="rounded-full" />
					<div className="mt-3 flex justify-between">
						<SkeletonBlock className="h-7 w-16" />
						<SkeletonBlock className="h-7 w-16" />
					</div>
					<SkeletonBlock className="mt-[9px] h-3.5 w-1/2" />
				</div>
			) : (
				<p className="mt-1.5 text-[13.5px] text-slate-600">{notReadyYet(days, analytics?.coverage?.available)}</p>
			)}
		</div>
	);

	return (
		<section
			aria-labelledby="pair-rate"
			className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-raised"
		>
			<div className={children ? "grid xl:grid-cols-[minmax(0,1fr)_minmax(360px,440px)]" : ""}>
				<div className="hero-body flex min-w-0 flex-col px-4 pb-5 pt-4 sm:px-7 sm:pb-6 sm:pt-6">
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
						{showDates && asOf && (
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
						{onTurn && (
							<button
								type="button"
								onClick={onTurn}
								className="pressable focus-ring rounded font-semibold text-measured underline underline-offset-2"
							>
								Show 1 {quote} in {base}
							</button>
						)}
					</p>

					{failed && !analytics ? (
						<div className="mt-2">
							{story}
							<SectionFailed title="We couldn’t load how this rate has moved" onRetry={onRetry} />
						</div>
					) : children ? (
						<div className="mt-2">
							{story}
							<div className="mt-6">{where}</div>
						</div>
					) : (
						/* Without a side panel the card has the width for two halves: the
						   story on the left, the range on the right, so the whole answer
						   fits on one screen. It splits on the card's own width (a container
						   query in index.css), not the window's, because the card is narrow
						   beside the converter on a laptop and wide on a tablet. */
						<div className="hero-split mt-2">
							{story}
							<div className="hero-where">{where}</div>
						</div>
					)}
				</div>

				{children ? (
					<div className="min-w-0 border-t border-slate-200 bg-slate-50/60 px-3 py-5 sm:px-7 xl:border-l xl:border-t-0">
						{children}
					</div>
				) : null}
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
		<div className="min-w-0 rounded-2xl bg-slate-50 px-4 py-3.5 sm:p-4">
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

	const { days } = rangeOf(analytics);
	const rate = analytics.currentRate;
	const notEnough = notReadyYet(days, analytics.coverage?.available);

	// The move itself is the headline of the rate card, so Direction carries the
	// evidence behind the label (how many days rose) rather than restating it.
	const arrow = trendArrow(analytics.trend);
	const trendHead = trendHeadline(analytics.trend, base, quote);
	const trendDetail = risingDaysSentence(analytics.dayCounts);

	const momentum = MOMENTUM[analytics.momentum] ?? null;
	const momentumDetail = momentumSentence(analytics.momentum);

	const swings = volatilityName(analytics.volatility);
	const yearly = Number.isFinite(analytics.annualisedVolPct)
		? ` Over a year that adds up to about ${analytics.annualisedVolPct.toFixed(0)}%.`
		: "";
	const swingDetail = `${typicalDayMove(analytics.typicalDailyMovePct, rate, base, quote) || ""}${yearly}`.trim();

	return (
		<section
			id="full-picture"
			aria-labelledby="full-picture-title"
			className="scroll-mt-20 rounded-[20px] border border-slate-200 bg-white p-4 shadow-card sm:p-7"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<h2 id="full-picture-title" className="text-[20px] font-bold tracking-tight text-slate-900">
					The full picture
				</h2>
				<p className="text-[13px] text-slate-500">
					How {base} → {quote} behaved, {windowPhrase(days)}
				</p>
			</div>

			<div className="mt-5 grid gap-5">
				{/* The three measures behind the score. Range position is in the rate card. */}
				<div className="grid min-w-0 gap-3 sm:grid-cols-3">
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
						info="Whether the latest moves are bigger or smaller than the earlier ones."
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
				</div>

				{/* Every window at once, including 1 and 14 days, which the chart's
				    period filter doesn't offer. */}
				<EveryWindow change={analytics.change} base={base} quote={quote} />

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
							<ScoreParts analytics={analytics} base={base} quote={quote} />
						</div>
					)}
					<p className="mt-3 text-[12.5px] text-slate-500 lg:col-start-1 lg:row-start-3">
						The score only describes past movement. It isn&apos;t a buy, sell or hold rating, and it isn&apos;t a
						forecast.
					</p>
				</>
			)}
		</div>
	);
}
