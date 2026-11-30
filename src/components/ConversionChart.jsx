// components/ConversionChart.jsx
import {
	AreaChart,
	XAxis,
	YAxis,
	Tooltip,
	CartesianGrid,
	ResponsiveContainer,
	Area,
	ReferenceDot,
} from "recharts";
import { LoadingRegion } from "./Skeleton";
import LoadingComponent from "./LoadingComponent";
import PeriodFilter from "./PeriodFilter";
import formatRate from "../services/rateFormatter";
import { formatDate } from "../services/dateFormat";
import { windowPhrase } from "../services/plainLanguage";
import { getPeriod } from "../config/periods";

/**
 * The header — title, live rate and the period filter — always renders.
 *
 * Previously this component returned early for loading, error and empty states,
 * which unmounted the filter along with the chart. That made the filter
 * disappear for the duration of every refetch, so a user who wanted to change
 * the window again had to wait for the fetch they had just triggered to finish.
 * Only the chart body swaps now; the control that drives it stays put.
 */
function ChartHeader({
	base,
	quote,
	conversionRate,
	period,
	setPeriod,
	rangeLabel,
	change,
}) {
	// The rate is legitimately null while the quote loads or the pair is changing.
	const hasRate = conversionRate !== null && Number.isFinite(conversionRate);

	// A rate is only meaningful between two named currencies. During a window change
	// the history query drops to undefined for a frame while the quote survives it,
	// which used to print "1 undefined = 1330.64 undefined". "Loading current rate…"
	// is the honest answer for that frame: the figure exists, the pair it belongs to
	// does not yet.
	const pairKnown =
		typeof base === "string" &&
		base.length > 0 &&
		typeof quote === "string" &&
		quote.length > 0;
	const rateLine = hasRate && pairKnown
		? `1 ${base} = ${formatRate(conversionRate)} ${quote}`
		: "Getting today's rate…";

	// Title and rate on the left, the control on the right, sharing one baseline
	// row. The filter sits opposite the figures it changes them, and above it on
	// narrow screens rather than squeezing the chart.
	//
	// `min-w-0` on the figures column is load-bearing. The filter is a fixed-width
	// segmented control with six options and will not compress, so without it the
	// text column refused to shrink below its content width and pushed the control
	// off the right edge of the card entirely — the 1Y option was simply not on
	// screen, with no scrollbar to reveal it.
	return (
		<div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 p-4 pb-0 mb-8">
			<div className="min-w-0 flex-1 basis-[14rem]">
				<h2 className="text-lg font-semibold tracking-tight">
					{pairKnown
						? `${base} to ${quote}, ${windowPhrase(getPeriod(period).analyticsDays)}`
						: "Past rates"}
				</h2>
				{rangeLabel && <p className="mt-0.5 text-[13px] text-slate-500">{rangeLabel}</p>}
				<p className="num mt-1 text-base font-semibold text-slate-700">{rateLine}</p>
			</div>

			<PeriodFilter
				value={period}
				onchange={setPeriod}
				change={change}
				base={pairKnown ? base : null}
				quote={pairKnown ? quote : null}
			/>
		</div>
	);
}

export default function ConversionChart({
	data,
	base,
	quote,
	conversionRate,
	isLoading,
	error,
	period,
	setPeriod,
	change,
	anomalies = [],
}) {
	const hasData = Array.isArray(data) && data.length > 0;

	const firstDate = hasData ? String(data[0].date).slice(0, 10) : null;
	const lastDate = hasData ? String(data[data.length - 1].date).slice(0, 10) : null;
	const rangeLabel = hasData
		? `${formatDate(firstDate, { long: true })} – ${formatDate(lastDate, { long: true })}`
		: null;

	// Unusual days that fall on a plotted date, so the marker sits on the line.
	const plotted = hasData ? new Map(data.map((d) => [String(d.date).slice(0, 10), d])) : new Map();
	const markers = (anomalies || []).filter((a) => plotted.has(a.date));

	return (
		<div className="w-full h-full flex flex-col">
			<ChartHeader
				base={base}
				quote={quote}
				conversionRate={conversionRate}
				period={period}
				setPeriod={setPeriod}
				rangeLabel={rangeLabel}
				change={change}
			/>

			<div className="flex-1 min-h-[450px] lg:min-h-96 pr-4 pb-4">
				{isLoading && (
					<LoadingRegion isLoading label="Rate history">
						<div className="content-center">
							<LoadingComponent />
						</div>
					</LoadingRegion>
				)}

				{!isLoading && error && (
					<div className="p-6 text-center text-gray-600">
						Couldn&apos;t load past rates. Check your connection and refresh the page.
					</div>
				)}

				{!isLoading && !error && !hasData && (
					<div className="p-6 text-center text-gray-600">
						We don&apos;t have past rates for this pair yet. Today&apos;s rate is shown above.
					</div>
				)}

				{!isLoading && !error && hasData && (
					<ResponsiveContainer width="100%" height="100%">
						<AreaChart data={data}>
							<defs>
								<linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
									<stop offset="5%" stopColor="#007BFF" stopOpacity={0.8} />
									<stop offset="95%" stopColor="#007BFF" stopOpacity={0} />
								</linearGradient>
							</defs>
							<CartesianGrid strokeDasharray="4" />
							<XAxis
								dataKey="date"
								tickFormatter={(d) => formatDate(String(d).slice(0, 10)).replace(/ \d{4}$/, "")}
								fontSize={14}
							/>
							<YAxis
								domain={["auto", "auto"]}
								tickFormatter={(v) => formatRate(v)}
								width={65}
								fontSize={14}
							/>
							<Tooltip
								formatter={(value) => [
									value === null || value === undefined
										? "—"
										: `1 ${base} = ${formatRate(value)} ${quote}`,
									null,
								]}
								separator=""
								cursorStyle={{ opacity: 0.1 }}
								wrapperStyle={{ backgroundColor: "#000" }}
								labelFormatter={(label) => formatDate(String(label).slice(0, 10), { long: true })}
							/>

							<Area
								type="monotone"
								dataKey="value"
								stroke="#007BFF"
								strokeWidth={2}
								fillOpacity={1}
								fill="url(#colorRate)"
							/>
							{markers.map((a) => (
								<ReferenceDot
									key={a.date}
									x={plotted.get(a.date).date}
									y={plotted.get(a.date).value}
									r={6}
									fill="#8f5605"
									stroke="#fff"
									strokeWidth={2}
									ifOverflow="extendDomain"
									label={{
										value: "Unusual day",
										position: "top",
										fontSize: 12,
										fill: "#8f5605",
									}}
								/>
							))}
						</AreaChart>
					</ResponsiveContainer>
				)}
			</div>
		</div>
	);
}
