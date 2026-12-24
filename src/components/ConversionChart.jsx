// components/ConversionChart.jsx
import {
	AreaChart,
	XAxis,
	YAxis,
	Tooltip,
	CartesianGrid,
	ResponsiveContainer,
	Area,
	ReferenceArea,
	ReferenceDot,
} from "recharts";
import { ArrowTrendingDownIcon, ArrowTrendingUpIcon, MinusIcon } from "@heroicons/react/24/outline";
import { LoadingRegion, SkeletonBlock } from "./Skeleton";
import { SectionFailed } from "../features/today/PairMessage";
import { useAfter } from "../hooks/useAfter";
import PeriodFilter from "./PeriodFilter";
import { fmtRate } from "../services/rateFormat";
import { pctSign } from "../services/percentFormat";
import { formatDate } from "../services/dateFormat";
import { notReadyYet, severityName, spanPhrase, windowPhrase } from "../services/plainLanguage";
import { getPeriod } from "../config/periods";
import { buildChartSeries } from "./chartSeries";

// Colours from the design tokens (tailwind.config.js). Recharts draws SVG and
// can't take Tailwind classes, so the values are repeated here once.
const MEASURED = "#2b4ed8";
const POSSIBLE = "#8f5605";
const POSSIBLE_SOFT = "#fdf1dd";
const HAIRLINE = "#e2e8f0";
const MUTED = "#64748b";

/**
 * The selected window's change, stated next to the window it belongs to
 * (backlog item 7: "keep selected period and percentage change clearly
 * associated"). The rate itself is the rate card's headline, so the chart no
 * longer repeats it.
 */
function PeriodChange({ base, quote, days, pct, status }) {
	const pairKnown = Boolean(base) && Boolean(quote);
	if (status === "loading") return <SkeletonBlock className="mt-1.5 h-6 w-60 max-w-full" />;
	// Not measured: the chart's body says why.
	if (!pairKnown || !Number.isFinite(pct)) return null;
	const sign = pctSign(pct);
	const up = sign > 0;
	const down = sign < 0;
	const Icon = up ? ArrowTrendingUpIcon : down ? ArrowTrendingDownIcon : MinusIcon;
	const span = spanPhrase(days);
	const over = span === "day" ? "over the last day" : `over the last ${span}`;
	return (
		<p
			data-period-change
			className={`num mt-1.5 flex items-center gap-1.5 text-[14px] font-semibold tabular-nums ${
				up ? "text-direction-up" : down ? "text-direction-down" : "text-slate-700"
			}`}
		>
			<Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
			<span>
				{sign === 0
					? `${base} about level with ${quote} ${over}`
					: `${base} ${up ? "up" : "down"} ${Math.abs(pct).toFixed(2)}% against ${quote} ${over}`}
			</span>
		</p>
	);
}

/**
 * The header — title, the window's change and the period filter — always
 * renders. Only the chart body swaps for loading, error and empty states, so the
 * control that drives the chart never disappears mid-refetch.
 *
 * `min-w-0` on the text column is load-bearing: the filter is a fixed-width
 * segmented control and without it the text refused to shrink and pushed the
 * control off the card.
 */
function ChartHeader({ base, quote, period, setPeriod, rangeLabel, isLoading, change, status, available }) {
	const pairKnown = typeof base === "string" && base.length > 0 && typeof quote === "string" && quote.length > 0;
	const days = getPeriod(period).analyticsDays;

	return (
		<div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-4 pt-4 sm:px-6 sm:pt-5">
			<div className="min-w-0 flex-1 basis-[14rem]">
				<h2 className="text-[17px] font-bold tracking-tight text-slate-900">
					{pairKnown ? `${base} to ${quote}, ${windowPhrase(days)}` : "Past rates"}
				</h2>
				{rangeLabel ? (
					<p className="mt-0.5 text-[12px] text-slate-500">{rangeLabel}</p>
				) : isLoading ? (
					<SkeletonBlock className="my-[3px] h-3 w-44" />
				) : null}
				<PeriodChange base={pairKnown ? base : null} quote={pairKnown ? quote : null} days={days} pct={change?.[days]} status={status} />
			</div>

			<PeriodFilter
				value={period}
				onchange={setPeriod}
				change={change}
				base={pairKnown ? base : null}
				quote={pairKnown ? quote : null}
				status={status}
				available={available}
			/>
		</div>
	);
}

/**
 * What a reader sees when they point at, tap or drag across a day: the exact
 * date, the rate, the change since the previous recorded day, and, when it
 * applies, why the day is marked or why there is no line.
 */
export function ChartTooltip({ active, payload, base, quote, rate = null }) {
	if (!active || !payload?.length) return null;
	const point = payload[0]?.payload;
	if (!point) return null;
	const daySign = pctSign(point.dayChangePct);

	return (
		<div
			className="max-w-[260px] rounded-xl border border-slate-200 bg-white/95 px-3 py-2.5 text-[12.5px] shadow-raised backdrop-blur"
			data-chart-tooltip
		>
			<p className="font-semibold text-slate-900">{formatDate(point.day, { long: true })}</p>
			{point.missing ? (
				<p className="mt-1 leading-snug text-slate-600">
					We have no rate for this day, so the line has a gap here.
				</p>
			) : (
				<>
					<p className="num mt-1 tabular-nums text-slate-800">
						1 {base} = <b>{fmtRate(point.value, rate ?? point.value)}</b> {quote}
					</p>
					{Number.isFinite(point.dayChangePct) && (
						<p
							className={`num mt-0.5 tabular-nums ${
								daySign > 0
									? "text-direction-up"
									: daySign < 0
										? "text-direction-down"
										: "text-slate-500"
							}`}
						>
							{daySign > 0 ? "Up" : daySign < 0 ? "Down" : "Level"}
							{daySign !== 0 ? ` ${Math.abs(point.dayChangePct).toFixed(2)}%` : ""} since{" "}
							{point.afterGap ? "the last recorded day" : "the day before"}
						</p>
					)}
					{point.anomaly && (
						<p className="mt-1.5 rounded-lg bg-possible-soft px-2 py-1.5 leading-snug text-possible">
							{point.anomaly.spanDays > 1 ? (
								<>
									<b>{severityName(point.anomaly.severity)} move.</b> It covers {point.anomaly.spanDays} days,
									because we have no rate in between, and it’s much bigger than this pair’s usual move over
									that time.
								</>
							) : (
								<>
									<b>{severityName(point.anomaly.severity)} day.</b> This pair moved much more than it
									usually does in a day.
								</>
							)}
						</p>
					)}
				</>
			)}
		</div>
	);
}

/** The key under the chart. Only lists what is actually drawn. */
function ChartKey({ markers, gaps }) {
	if (!markers && !gaps) return null;
	return (
		<ul
			className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-slate-100 px-4 py-3 text-[12px] leading-snug text-slate-600 sm:px-6"
			data-chart-key
		>
			{markers > 0 && (
				<li className="flex items-start gap-2">
					<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className="mt-0.5 shrink-0">
						<circle cx="6" cy="6" r="4.5" fill={POSSIBLE_SOFT} stroke={POSSIBLE} strokeWidth="2" />
					</svg>
					<span>
						<b className="font-semibold text-slate-800">Unusual day</b>: the rate moved several times more than it
						normally does in a day. Hover over or tap the dot for details.
					</span>
				</li>
			)}
			{gaps > 0 && (
				<li className="flex items-start gap-2">
					<span
						aria-hidden="true"
						className="chart-gap-swatch mt-0.5 h-3 w-4 shrink-0 rounded-[3px] border border-dashed border-slate-400"
					/>
					<span>
						<b className="font-semibold text-slate-800">No rate recorded</b> on {gaps === 1 ? "one day" : `${gaps} days`}.
						The line has a gap there.
					</span>
				</li>
			)}
		</ul>
	);
}

/**
 * A rate with missing days on both sides has no line segment to sit on, so it
 * would vanish. Draw just those as a small dot; every other day stays a line.
 */
function renderIsolatedDot({ cx, cy, index, payload }) {
	const key = `dot-${index}`;
	if (!payload?.isolated || !Number.isFinite(cx) || !Number.isFinite(cy)) return <g key={key} />;
	return <circle key={key} cx={cx} cy={cy} r={2.5} fill={MEASURED} />;
}

/**
 * `status` describes `change`, which comes from a separate request: "loading",
 * "failed", or "loaded", the only one in which a missing figure means the history
 * is too short. `available` is how many days of rates there are.
 */
export default function ConversionChart({
	data,
	base,
	quote,
	isLoading,
	error,
	onRetry,
	period,
	setPeriod,
	change,
	status = "loaded",
	available,
	anomalies = [],
}) {
	const isSlow = useAfter(Boolean(isLoading), 4000);
	const days = getPeriod(period).analyticsDays;
	const isShort = status === "loaded" && !Number.isFinite(change?.[days]);
	const { points, gaps, missingCount } = buildChartSeries(data, anomalies);
	const hasData = points.length > 0;
	// The newest recorded rate sets the decimals for every label on the chart.
	const rate = [...points].reverse().find((p) => Number.isFinite(p.value))?.value ?? null;

	const firstDate = hasData ? points[0].day : null;
	const lastDate = hasData ? points[points.length - 1].day : null;
	const rangeLabel = hasData
		? `${formatDate(firstDate, { long: true })} – ${formatDate(lastDate, { long: true })}`
		: null;

	const markers = points.filter((p) => p.anomaly && !p.missing);
	// Room for the longest label: a rate like 0.0007148 needs more than 1,398.92.
	const axisWidth = Math.max(64, Math.min(96, 16 + fmtRate(rate).length * 7));
	// Thin out the axis on long windows so labels never collide on a phone.
	const tickGap = points.length > 120 ? 40 : 24;

	return (
		<div className="flex h-full w-full flex-col">
			<ChartHeader base={base} quote={quote} period={period} setPeriod={setPeriod} rangeLabel={rangeLabel} isLoading={isLoading} change={change} status={status} available={available} />

			<div className="mt-4 h-[280px] pb-2 pr-3 sm:h-[380px] sm:pr-5">
				{isLoading && (
					<LoadingRegion isLoading label="Rate history" className="relative h-full pl-4 sm:pl-6">
						<SkeletonBlock className="h-full w-full" rounded="rounded-xl" />
						{isSlow && (
							<p className="absolute inset-0 grid place-items-center text-[14px] font-medium text-slate-600">Still loading…</p>
						)}
					</LoadingRegion>
				)}

				{!isLoading && error && (
					<SectionFailed title="We couldn’t load the past rates" onRetry={onRetry} className="h-full" />
				)}

				{!isLoading && !error && (isShort || !hasData) && (
					<p className="grid h-full place-items-center px-6 text-center text-[15px] text-slate-600" data-short-history>
						{notReadyYet(days, available)}
					</p>
				)}

				{!isLoading && !error && !isShort && hasData && (
					<ResponsiveContainer width="100%" height="100%">
						<AreaChart data={points} margin={{ top: 12, right: 4, bottom: 0, left: 0 }}>
							<defs>
								<linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0%" stopColor={MEASURED} stopOpacity={0.22} />
									<stop offset="100%" stopColor={MEASURED} stopOpacity={0} />
								</linearGradient>
								<pattern id="gapHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
									<line x1="0" y1="0" x2="0" y2="6" stroke="#94a3b8" strokeWidth="1.5" strokeOpacity="0.45" />
								</pattern>
							</defs>
							<CartesianGrid vertical={false} stroke={HAIRLINE} />
							<XAxis
								dataKey="day"
								tickFormatter={(d) => formatDate(d).replace(/ \d{4}$/, "")}
								tick={{ fontSize: 12, fill: MUTED }}
								tickLine={false}
								axisLine={{ stroke: HAIRLINE }}
								minTickGap={tickGap}
							/>
							<YAxis
								domain={["auto", "auto"]}
								tickFormatter={(v) => fmtRate(v, rate ?? v)}
								width={axisWidth}
								tick={{ fontSize: 12, fill: MUTED }}
								tickLine={false}
								axisLine={false}
							/>
							{gaps.map((g) => (
								<ReferenceArea
									key={`${g.from}-${g.to}`}
									x1={g.from}
									x2={g.to}
									fill="url(#gapHatch)"
									fillOpacity={1}
									stroke="#94a3b8"
									strokeOpacity={0.5}
									strokeDasharray="3 3"
									ifOverflow="hidden"
								/>
							))}
							<Tooltip
								content={<ChartTooltip base={base} quote={quote} rate={rate} />}
								cursor={{ stroke: MEASURED, strokeOpacity: 0.35, strokeDasharray: "3 3" }}
								isAnimationActive={false}
							/>
							<Area
								type="monotone"
								dataKey="value"
								stroke={MEASURED}
								strokeWidth={2}
								fillOpacity={1}
								fill="url(#colorRate)"
								connectNulls={false}
								dot={renderIsolatedDot}
								activeDot={{ r: 5, fill: MEASURED, stroke: "#fff", strokeWidth: 2 }}
							/>
							{markers.map((p) => (
								<ReferenceDot
									key={p.day}
									x={p.day}
									y={p.value}
									r={5.5}
									fill={POSSIBLE_SOFT}
									stroke={POSSIBLE}
									strokeWidth={2}
									ifOverflow="extendDomain"
								/>
							))}
						</AreaChart>
					</ResponsiveContainer>
				)}
			</div>

			{isLoading && (
				<div aria-hidden="true" className="border-t border-slate-100 px-4 py-3 sm:px-6">
					<SkeletonBlock className="h-[39px] w-full sm:w-2/3" />
				</div>
			)}
			{!isLoading && !error && !isShort && hasData && <ChartKey markers={markers.length} gaps={missingCount} />}
		</div>
	);
}
