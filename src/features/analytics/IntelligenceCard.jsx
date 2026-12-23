import { useEffect, useState } from "react";
import { FieldLabel, InfoTip, RegisterPill } from "./primitives";
import RangeExtremes from "./RangeExtremes";
import { fmtRate, fmtRateLine } from "../../services/rateFormat";
import { formatDate } from "../../services/dateFormat";
import CurrencyFlag from "../../components/CurrencyFlag";
import { useCountUp } from "../../hooks/useCountUp";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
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
 * The rate card — one card, one reading.
 *
 * It opens with the thing people came for (today's rate) and one plain sentence
 * that combines the measurements below it, the way a flight search says "prices
 * are typical" before showing the range. The three measures then answer the
 * follow-up questions in plain words: where is today's rate in the recent range,
 * which currency is gaining, and how much does it usually move. The score sits
 * underneath, with what it means and what it is made of.
 *
 * Every figure comes from the engine. The wording is chosen in
 * services/plainLanguage.js from the engine's stable keys, so the words always
 * name which currency got stronger.
 */

/** One column of the measures grid. Renders honestly when there is nothing to measure yet. */
function Measure({ label, info, value, detail, unavailable, children }) {
	const missing = value === null || value === undefined;

	return (
		<div className="min-w-0 px-5 py-4" data-measure={label}>
			<FieldLabel>
				{label}
				{info && <InfoTip label={label.toLowerCase()}>{info}</InfoTip>}
			</FieldLabel>
			{missing ? (
				<>
					<p className="mt-1.5 text-[19px] font-bold leading-tight text-slate-300">—</p>
					<p className="mt-1.5 text-[12px] leading-snug text-slate-400">
						{unavailable || notReadyYet()}
					</p>
				</>
			) : (
				<>
					<p className="mt-1.5 text-[15px] font-semibold leading-snug text-slate-900">{value}</p>
					{detail && (
						<p className="mt-1.5 text-[12px] leading-snug text-slate-500">{detail}</p>
					)}
					{children}
				</>
			)}
		</div>
	);
}

/**
 * The range as a plain track with one marker for today.
 *
 * A filled bar reads as progress or loading. A single dot on a track, low on the
 * left and high on the right, is the convention people already know from 52-week
 * range bars and flight price ranges.
 */
export function RangeTrack({ positionPct, rate, revealed, reducedMotion }) {
	const at = Math.max(0, Math.min(100, positionPct));
	// Keep the label inside the card at either end.
	const labelShift = at < 15 ? "translate-x-0" : at > 85 ? "-translate-x-full" : "-translate-x-1/2";

	return (
		<span className="relative mt-7 block h-1 w-full rounded-full bg-slate-100" data-range-track>
			<span
				aria-hidden="true"
				className="absolute left-0 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-400 ring-2 ring-white"
			/>
			<span
				aria-hidden="true"
				className="absolute right-0 top-1/2 h-2 w-2 -translate-y-1/2 translate-x-1/2 rounded-full bg-measured-deep ring-2 ring-white"
			/>
			<span
				className={`absolute bottom-2.5 whitespace-nowrap text-[11px] font-semibold text-measured ${labelShift}`}
				style={{ left: `${at}%` }}
			>
				Today {fmtRate(rate)}
			</span>
			<span
				aria-hidden="true"
				data-today-marker
				className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-measured shadow"
				style={{
					left: `${revealed || reducedMotion ? at : 0}%`,
					transition: reducedMotion ? undefined : "left 800ms cubic-bezier(0.22, 1, 0.36, 1)",
				}}
			/>
		</span>
	);
}

/**
 * The score as a semicircle that fills as the number counts up.
 *
 * The full track is drawn at full length and the fill is a proportion of exactly
 * that, so a score of 40 fills two fifths of a fixed track every time. The figure
 * is exposed to assistive technology once, through the label.
 */
export function ScoreGauge({ score, band, size = 104 }) {
	const reducedMotion = usePrefersReducedMotion();
	const radius = 40;
	const circumference = Math.PI * radius;

	const shown = useCountUp(score, reducedMotion ? 0 : 900, 120);

	const [revealed, setRevealed] = useState(reducedMotion);
	useEffect(() => {
		if (reducedMotion) {
			setRevealed(true);
			return undefined;
		}
		const frame = requestAnimationFrame(() => setRevealed(true));
		return () => cancelAnimationFrame(frame);
	}, [reducedMotion, score]);

	const track = "M12,50 A40,40 0 0 1 92,50";
	const filledFraction = Math.max(0, Math.min(1, score / 100));

	return (
		<svg
			width={size}
			height={Math.round((size * 60) / 104)}
			viewBox="0 0 104 60"
			role="img"
			aria-label={`Ratevo Trend Score ${score} out of 100, ${band}`}
			className="shrink-0 overflow-visible"
		>
			<path d={track} fill="none" stroke="#eef2f7" strokeWidth="9" strokeLinecap="round" />
			<path
				d={track}
				fill="none"
				stroke="#2b4ed8"
				strokeWidth="9"
				strokeLinecap="round"
				strokeDasharray={circumference}
				strokeDashoffset={revealed ? circumference * (1 - filledFraction) : circumference}
				style={
					reducedMotion
						? undefined
						: { transition: "stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1)" }
				}
			/>
			<text
				x="52"
				y="46"
				textAnchor="middle"
				aria-hidden="true"
				style={{ fontSize: "26px", fontWeight: 800, fill: "#0f172a" }}
			>
				{Math.round(shown)}
			</text>
		</svg>
	);
}

export default function IntelligenceCard({ analytics, baseCurrency, quoteCurrency }) {
	const [showBreakdown, setShowBreakdown] = useState(false);
	const [showMethod, setShowMethod] = useState(false);
	// On a phone the details fold behind one button so the converter is reachable
	// without scrolling past the whole card. From `sm` up they are always shown.
	const [showDetails, setShowDetails] = useState(false);
	const reducedMotion = usePrefersReducedMotion();
	const rangePosition = analytics?.range?.positionPct ?? null;

	const [barRevealed, setBarRevealed] = useState(reducedMotion);
	useEffect(() => {
		if (reducedMotion) {
			setBarRevealed(true);
			return undefined;
		}
		const frame = requestAnimationFrame(() => setBarRevealed(true));
		return () => cancelAnimationFrame(frame);
	}, [reducedMotion, rangePosition]);

	if (!analytics) return null;

	const range = analytics.range;
	// `position` is 0–1; older payloads carry only the percentage.
	const position =
		range && Number.isFinite(range.position)
			? range.position
			: range && Number.isFinite(range.positionPct)
				? range.positionPct / 100
				: null;
	const score = analytics.score;
	const detail = analytics.scoreDetail;
	const components = detail?.components || [];

	const scoreMissing = score === null || score === undefined;
	const days = range?.days ?? analytics.period;

	// The engine's pair is preferred over the props because it is the pair the
	// measurements were computed from.
	const base =
		typeof analytics.base === "string" && analytics.base ? analytics.base : baseCurrency || null;
	const quote =
		typeof analytics.quote === "string" && analytics.quote ? analytics.quote : quoteCurrency || null;
	const pairKnown = Boolean(base && quote);

	const currentRate = analytics.currentRate;
	const hasRate = currentRate !== null && currentRate !== undefined && Number.isFinite(currentRate);
	const rateLine = pairKnown && hasRate ? fmtRateLine(base, quote, currentRate) : null;
	const summary = pairKnown ? summarySentence(analytics, base, quote) : null;
	const asOf = analytics.coverage?.last ? formatDate(analytics.coverage.last) : null;

	const bandName = scoreBandName(detail?.band) || analytics.scoreBand;

	// A score is a statement about a period. Only say so when the period differs
	// from the one asked for, or gaps shortened it.
	const windowNote = (() => {
		const measured = analytics.measured;
		if (!measured || measured.spanDays === null) return null;
		if (measured.substituted) {
			return `Based on the ${windowPhrase(measured.spanDays)}, because we don't have ${measured.requested} days of rates yet.`;
		}
		return null;
	})();

	const trendHead = pairKnown ? trendHeadline(analytics.trend, base, quote) : null;
	const arrow = trendArrow(analytics.trend);
	const trendDetail = [
		pairKnown ? moveSentence(analytics.move, analytics.changePct, base, quote, days) : null,
		risingDaysSentence(analytics.dayCounts),
	]
		.filter(Boolean)
		.join(" ");

	const notEnough = notReadyYet(days, analytics.coverage?.available);

	return (
		<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
			{/* ---- today's rate, and what it means in one sentence ---- */}
			<div className="px-5 pb-4 pt-5">
				{pairKnown ? (
					<p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] text-slate-400">
						<span className="inline-flex items-center gap-1 font-semibold text-slate-600">
							<CurrencyFlag code={base} />
							{base}
						</span>
						<span aria-hidden="true" className="text-slate-300">
							→
						</span>
						<span className="inline-flex items-center gap-1 font-semibold text-slate-600">
							<CurrencyFlag code={quote} />
							{quote}
						</span>
						<span aria-hidden="true">·</span>
						<span>
							mid-market rate
							<InfoTip label="the mid-market rate">
								The midpoint between what banks pay for a currency and what they sell it for.
								Banks and money transfer services usually give you less than this.
							</InfoTip>
						</span>
						{asOf && (
							<>
								<span aria-hidden="true">·</span>
								<span>updated {asOf}</span>
							</>
						)}
					</p>
				) : null}
				<p
					className="num mt-1 text-[19px] font-bold leading-tight tabular-nums text-slate-900"
					data-rate-line
				>
					{rateLine ?? "Choose two currencies to see their rate"}
				</p>
				{summary && (
					<p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-slate-500" data-summary>
						{summary}
					</p>
				)}
				<button
					type="button"
					onClick={() => setShowDetails((v) => !v)}
					aria-expanded={showDetails}
					className="pressable mt-2 rounded-lg px-0 py-1 text-[13px] font-semibold text-measured sm:hidden"
				>
					{showDetails ? "Hide the details" : "See the details"}
				</button>
			</div>

			<div className={`${showDetails ? "block" : "hidden"} sm:block`} data-details>
				{/* ---- the three measures ---- */}
				<div className="grid divide-y divide-slate-200 border-t border-slate-200 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
					<Measure
						label={windowPhrase(days).replace(/^./, (c) => c.toUpperCase())}
						info={`The lowest and highest rate recorded in the ${windowPhrase(days)}, and where today's rate sits between them.`}
						value={range ? rangePositionPhrase(position, days) : null}
						unavailable={notEnough}
					>
						{range && position !== null && (
							<>
								<RangeTrack
									positionPct={position * 100}
									rate={currentRate}
									revealed={barRevealed}
									reducedMotion={reducedMotion}
								/>
								<RangeExtremes range={range} coverageWindow={analytics?.coverage?.window} />
							</>
						)}
					</Measure>

					<Measure
						label="Direction"
						info={`Whether 1 ${base ?? "unit"} has been buying more or less ${quote ?? ""} over the period, and how consistently. A day counts as rising when the rate ended higher than the day before.`}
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
						unavailable={notEnough}
					/>

					<Measure
						label="How much it moves"
						info={
							analytics.annualisedVolPct !== null && analytics.annualisedVolPct !== undefined
								? `How big the rate's day-to-day changes usually are. Bigger swings mean the rate you get could be quite different tomorrow. Over a year that adds up to about ${analytics.annualisedVolPct.toFixed(0)}%.`
								: "How big the rate's day-to-day changes usually are. Bigger swings mean the rate you get could be quite different tomorrow."
						}
						value={volatilityName(analytics.volatility)}
						detail={typicalDayMove(analytics.typicalDailyMovePct, currentRate, base, quote)}
						unavailable={notEnough}
					/>
				</div>

				{/* ---- the score, directly beneath what it summarises ---- */}
				<div className="border-t border-slate-200 px-5 py-4">
					<div className="flex flex-wrap items-start gap-x-4 gap-y-3">
						{scoreMissing ? (
							<div className="min-w-0">
								<div className="flex items-center gap-2">
									<span className="text-[13px] font-bold text-slate-400">Ratevo Trend Score</span>
									<RegisterPill kind="possible">Not ready yet</RegisterPill>
								</div>
								<p className="mt-1 text-[12px] leading-snug text-possible">{SCORE_NOT_READY}</p>
							</div>
						) : (
							<>
								<ScoreGauge score={score} band={bandName} />
								<div className="min-w-0 flex-1 basis-[14rem]">
									<p className="text-[13px] font-bold text-slate-900">
										Ratevo Trend Score <span className="font-medium text-slate-400">{score} / 100</span>
										<span className="text-slate-400"> · </span>
										<span className="text-measured">{bandName}</span>
									</p>
									<p className="mt-1 max-w-2xl text-[12px] leading-snug text-slate-500">
										{pairKnown ? scoreDefinition(base, quote, days) : null}
									</p>
									{windowNote && (
										<p className="mt-1 text-[11px] leading-snug text-slate-400">{windowNote}</p>
									)}
								</div>
							</>
						)}

						{!scoreMissing && components.length > 0 && (
							<button
								type="button"
								onClick={() => setShowBreakdown((v) => !v)}
								aria-expanded={showBreakdown}
								className="pressable ml-auto flex w-full shrink-0 items-center justify-end gap-1 self-start rounded-lg px-2 py-1.5 text-[13px] font-semibold text-measured hover:bg-measured-soft active:bg-measured-line sm:w-auto sm:justify-start"
							>
								{showBreakdown ? "Hide" : "What makes up this score"}
								<span aria-hidden="true" className="text-[15px] leading-none">
									{showBreakdown ? "−" : "›"}
								</span>
							</button>
						)}
					</div>

					{showBreakdown && !scoreMissing && (
						<div className="mt-4 border-t border-slate-100 pt-3">
							<ul className="divide-y divide-dashed divide-slate-200">
								{components.map((c) => {
									const f = scoreFactor(c, analytics, base, quote);
									return (
										<li key={c.key} className="py-2.5" data-factor={c.key}>
											<div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_28px] items-center gap-3">
												<span className="min-w-0 text-[11.5px] font-semibold text-slate-500">
													{f.name}
													{f.big && (
														<span className="ml-1.5 text-[10px] font-bold text-slate-300">
															big factor
														</span>
													)}
												</span>
												<span className="block h-1.5 overflow-hidden rounded-full bg-slate-100">
													<span
														className={`block h-full rounded-full ${
															c.key === "stability" && (c.steadiness ?? c.value) < 50 ? "bg-possible" : "bg-measured"
														}`}
														style={{ width: `${c.value}%` }}
													/>
												</span>
												<span className="num text-right text-[12px] font-bold tabular-nums text-slate-900">
													{c.value}
												</span>
											</div>
											{f.status && (
												<p className="mt-0.5 text-[11.5px] leading-snug text-slate-400">{f.status}</p>
											)}
										</li>
									);
								})}
							</ul>

							<button
								type="button"
								onClick={() => setShowMethod((v) => !v)}
								aria-expanded={showMethod}
								className="pressable mt-2 rounded-lg py-1 text-[12px] font-semibold text-measured underline underline-offset-2"
							>
								{showMethod ? "Hide how we calculate the score" : "How we calculate the score"}
							</button>

							{showMethod && (
								<div className="mt-2 text-[11.5px] leading-relaxed text-slate-500">
									<div className="num rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600">
										score = 0.30·how far it moved + 0.25·speeding up or slowing down +
										0.25·direction + 0.20·steadiness
									</div>
									<p className="mt-2">
										We score each part from 0 to 100 using the figures above for the {windowPhrase(days)}, then
										combine them using these fixed weights, so the same rates always give the same score. A part
										scores 50 when the rate has no clear direction, and goes above or below that depending on
										which way it moved. This is method version {detail?.version || "1.0.0"}.
									</p>
								</div>
							)}
						</div>
					)}
				</div>
			</div>
		</section>
	);
}
