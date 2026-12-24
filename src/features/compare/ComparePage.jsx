import { useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import {
	CartesianGrid,
	Line,
	LineChart,
	ReferenceArea,
	ReferenceLine,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { ArrowRightIcon, ArrowsRightLeftIcon, PlusIcon, XMarkIcon } from "@heroicons/react/20/solid";
import CurrencyFlag from "../../components/CurrencyFlag";
import Picker, { currencyOptions } from "../../components/Picker";
import { SkeletonBlock } from "../../components/Skeleton";
import { getconversionHistoryApi } from "../../services/currencyService";
import { QUERY_SETTINGS } from "../../services/request";
import { formatDate } from "../../services/dateFormat";
import { fmtRate } from "../../services/rateFormat";
import { pairHref } from "../../hooks/useHashRoute";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { quoteOrder } from "../../services/highInflation";
import { buildComparison, compareHref, fmtValue, seriesKey, startingPairs } from "./comparison";

/**
 * Compare pairs (backlog item 14): up to four pairs on one chart, rebased to a
 * shared starting point so their sizes can't mislead. Rules in comparison.js
 * and the API's docs/methodology.md §9.
 */

export const MAX_COMPARE = 4;

const PERIODS = [
	{ days: 7, label: "7D", words: "7 days" },
	{ days: 30, label: "30D", words: "30 days" },
	{ days: 90, label: "90D", words: "90 days" },
	{ days: 180, label: "6M", words: "6 months" },
	{ days: 365, label: "1Y", words: "year" },
];

/**
 * Four colours that stay apart for common colour-vision differences, with a
 * dash pattern each as a second cue. No red or green: those mean "rose" and
 * "fell" everywhere else in Ratevo, and a series is neither.
 */
const SERIES_STYLE = [
	{ color: "#2b4ed8", dash: undefined, name: "blue" },
	{ color: "#c2410c", dash: "6 3", name: "orange" },
	{ color: "#0b7a68", dash: "2 3", name: "teal" },
	{ color: "#7c3aed", dash: "8 3 2 3", name: "violet" },
];

function Segmented({ label, options, value, onChange }) {
	return (
		<div role="group" aria-label={label} className="flex items-stretch rounded-full border border-slate-200 bg-slate-100 p-1">
			{options.map((o) => {
				const active = o.value === value;
				return (
					<button
						key={o.value}
						type="button"
						aria-pressed={active}
						onClick={() => onChange(o.value)}
						className={`pressable focus-ring min-h-[34px] min-w-[2.75rem] flex-1 whitespace-nowrap rounded-full px-3 text-[13px] font-bold transition-colors ${
							active ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-200"
						}`}
					>
						{o.label}
					</button>
				);
			})}
		</div>
	);
}

function Swatch({ style, faded }) {
	return (
		<svg aria-hidden="true" width="22" height="8" className={`shrink-0 transition-opacity ${faded ? "opacity-30" : ""}`}>
			<line x1="1" y1="4" x2="21" y2="4" stroke={style.color} strokeWidth="2.5" strokeDasharray={style.dash} strokeLinecap="round" />
		</svg>
	);
}

function ChartTooltip({ active, payload, label, mode, styles }) {
	if (!active || !payload?.length) return null;
	const rows = [...payload]
		.filter((p) => p.value !== null && p.value !== undefined)
		.sort((a, b) => b.value - a.value);
	return (
		<div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-[12px] shadow-lg backdrop-blur">
			<p className="mb-1 font-semibold text-slate-700">{formatDate(label)}</p>
			{rows.map((p) => (
				<p key={p.dataKey} className="flex items-center gap-2 py-0.5">
					<Swatch style={styles[p.dataKey]} />
					<span className="text-slate-600">{p.dataKey.replace("-", " → ")}</span>
					<b className="num ml-auto pl-3 tabular-nums text-slate-900">{fmtValue(p.value, mode)}</b>
				</p>
			))}
			{rows.length < payload.length && <p className="mt-1 text-slate-600">No rate recorded for the rest</p>}
		</div>
	);
}

/** Pick two currencies and add the pair. */
function AddPair({ currencies, existing, onAdd, disabled }) {
	const options = useMemo(() => currencyOptions(currencies), [currencies]);
	const [base, setBase] = useState("USD");
	const [quote, setQuote] = useState("EUR");
	// A high-inflation currency goes second, as everywhere; Flip turns it round.
	const pair = quoteOrder(base, quote);
	const key = `${pair.base}-${pair.quote}`;
	const invalid = base === quote || existing.includes(key);
	const field = (label, value, set) => (
		<Picker
			label={label}
			showLabel
			value={value}
			onChange={set}
			options={options}
			searchPlaceholder="Search currency…"
			minWidth={300}
			className="w-[9.5rem]"
			renderValue={(o) => (
				<>
					<CurrencyFlag code={o?.value ?? value} className="h-[14px] w-[19px] rounded-[2px]" />
					<span>{o?.value ?? value}</span>
				</>
			)}
		/>
	);
	return (
		<form
			className="flex flex-wrap items-end gap-2"
			onSubmit={(e) => {
				e.preventDefault();
				if (!invalid && !disabled) onAdd({ base: pair.base, quote: pair.quote });
			}}
		>
			{field("From", base, setBase)}
			<ArrowRightIcon aria-hidden="true" className="mb-2.5 h-4 w-4 text-slate-400" />
			{field("To", quote, setQuote)}
			<button
				type="submit"
				disabled={invalid || disabled}
				className="pressable focus-ring inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-[13px] font-semibold text-white hover:bg-slate-800"
			>
				<PlusIcon aria-hidden="true" className="h-4 w-4" />
				Add pair
			</button>
			{disabled ? (
				<span className="pb-2 text-[12px] text-slate-500">Up to {MAX_COMPARE} pairs at once.</span>
			) : base === quote ? (
				<span className="pb-2 text-[12px] text-slate-500">Pick two different currencies.</span>
			) : existing.includes(key) ? (
				<span className="pb-2 text-[12px] text-slate-500">Already on the chart.</span>
			) : null}
		</form>
	);
}

/** Saved pairs the way the app quotes them, without the doubles that can create. */
function quotedPairs(saved) {
	const seen = new Set();
	return saved
		.map((p) => quoteOrder(p.base, p.quote))
		.map(({ base, quote }) => ({ base, quote }))
		.filter((p) => !seen.has(seriesKey(p)) && seen.add(seriesKey(p)));
}

export default function ComparePage({ currencies, savedPairs: saved = [], initial }) {
	const savedPairs = useMemo(() => quotedPairs(saved), [saved]);
	const [pairs, setPairs] = useState(() =>
		(initial?.pairs?.length ? initial.pairs : startingPairs(savedPairs)).slice(0, MAX_COMPARE)
	);
	const [days, setDays] = useState(() => (PERIODS.some((p) => p.days === initial?.period) ? initial.period : 90));
	const [mode, setMode] = useState("change");
	const [focus, setFocus] = useState(null);
	const isPhone = !useMediaQuery("(min-width: 640px)");
	const period = PERIODS.find((p) => p.days === days) || PERIODS[2];

	// The address bar always holds this exact comparison, so it can be shared.
	useEffect(() => {
		if (typeof window === "undefined") return;
		const next = compareHref(pairs, days);
		if (window.location.hash !== next) window.history?.replaceState?.(null, "", next);
	}, [pairs, days]);

	// Same cache key as the Today chart, so a pair already open there costs
	// nothing here.
	const results = useQueries({
		queries: pairs.map((p) => ({
			queryKey: ["conversionhistory", p.base, p.quote, days],
			queryFn: () => getconversionHistoryApi(p.base, p.quote, days),
			staleTime: 1000 * 60 * 10,
			...QUERY_SETTINGS,
		})),
	});
	const isLoading = results.some((r) => r.isLoading);
	const failed = pairs.filter((_, i) => results[i]?.error);

	const comparison = useMemo(
		() =>
			buildComparison(
				pairs
					.map((p, i) => ({ ...p, data: results[i]?.data?.data, window: results[i]?.data?.window }))
					.filter((s) => Array.isArray(s.data)),
				{ mode, days }
			),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[pairs, mode, days, results.map((r) => r.dataUpdatedAt).join(",")]
	);

	const styles = useMemo(
		() => Object.fromEntries(pairs.map((p, i) => [seriesKey(p), SERIES_STYLE[i % SERIES_STYLE.length]])),
		[pairs]
	);
	const keys = pairs.map(seriesKey);
	const bySeries = Object.fromEntries(comparison.series.map((s) => [s.key, s]));
	const ranked = [...comparison.series].sort((a, b) => (b.endValue ?? -Infinity) - (a.endValue ?? -Infinity));
	const baseLevel = mode === "index" ? 100 : 0;
	const suggestions = savedPairs.filter((p) => !keys.includes(seriesKey(p))).slice(0, 6);
	const full = pairs.length >= MAX_COMPARE;

	const add = (p) => setPairs((list) => (list.length >= MAX_COMPARE || list.some((x) => seriesKey(x) === seriesKey(p)) ? list : [...list, p]));
	const remove = (key) => setPairs((list) => list.filter((p) => seriesKey(p) !== key));
	const flip = (key) =>
		setPairs((list) => {
			const flipped = list.map((p) => (seriesKey(p) === key ? { base: p.quote, quote: p.base } : p));
			const seen = new Set(flipped.map(seriesKey));
			return seen.size === flipped.length ? flipped : list;
		});

	const baselineWords = comparison.baseline ? formatDate(comparison.baseline, { long: true }) : null;

	return (
		<section aria-labelledby="compare-title" className="mb-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
			<header className="mb-4 flex flex-wrap items-end justify-between gap-4">
				<div className="min-w-0">
					<h2 id="compare-title" className="text-[13px] font-semibold uppercase tracking-[0.08em] text-slate-500">
						Compare pairs
					</h2>
					<p className="mt-1 text-[22px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[26px]">
						How {pairs.length === 1 ? "this pair" : `${pairs.length} pairs`} moved{" "}
						<span className="text-slate-600">over the last</span> {period.words}
					</p>
					{baselineWords && (
						<p className="mt-1.5 text-[12.5px] text-slate-500" data-baseline>
							Every line starts at <b className="font-semibold text-slate-700">{mode === "index" ? "100" : "0%"}</b> on{" "}
							<b className="font-semibold text-slate-700">{baselineWords}</b>, the first day they all have a rate,
							and runs to {formatDate(comparison.end, { long: true })}.
						</p>
					)}
				</div>
				<div className="flex flex-wrap gap-2">
					<Segmented
						label="Time period"
						value={days}
						onChange={setDays}
						options={PERIODS.map((p) => ({ value: p.days, label: p.label }))}
					/>
					<Segmented
						label="Scale"
						value={mode}
						onChange={setMode}
						options={[
							{ value: "change", label: "% change" },
							{ value: "index", label: "Index 100" },
						]}
					/>
				</div>
			</header>

			<p className="mb-4 rounded-xl border border-measured-line/70 bg-measured-soft/40 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-600">
				<b className="font-semibold text-slate-800">How to read this.</b>{" "}Rates this different in size can&apos;t share
				an axis, so each line shows its {mode === "index" ? "rate as an index that starts at 100" : "% change since the start"}.
				A line going up means 1 unit of the first currency buys more of the second. Use{" "}
				<ArrowsRightLeftIcon aria-label="flip" className="inline h-3.5 w-3.5 align-[-2px]" /> to turn a pair round so
				every line reads the same way.
			</p>

			{/* ---- chart ---- */}
			<div className="relative">
				{isLoading && !comparison.points.length ? (
					<SkeletonBlock className="h-[260px] w-full sm:h-[320px]" rounded="rounded-xl" />
				) : pairs.length === 0 ? (
					<div className="grid h-[200px] place-items-center rounded-xl border border-dashed border-slate-200 text-[13px] text-slate-500">
						Add a pair below to start comparing.
					</div>
				) : !comparison.baseline ? (
					<div className="grid h-[200px] place-items-center rounded-xl border border-dashed border-slate-200 px-6 text-center text-[13px] text-slate-500">
						There&apos;s no day in this period when all of these pairs have a rate, so there&apos;s no fair place to start.
						Try a longer period.
					</div>
				) : (
					<figure aria-label={`Line chart comparing ${keys.map((k) => k.replace("-", " to ")).join(", ")}`}>
						<div className="h-[260px] w-full sm:h-[320px]">
							<ResponsiveContainer width="100%" height="100%">
								<LineChart data={comparison.points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
									<CartesianGrid stroke="#eef2f7" vertical={false} />
									<XAxis
										dataKey="date"
										tickFormatter={(d) => formatDate(d)}
										tick={{ fontSize: 12, fill: "#64748b" }}
										tickLine={false}
										axisLine={{ stroke: "#e2e8f0" }}
										minTickGap={isPhone ? 36 : 56}
									/>
									<YAxis
										tickFormatter={(v) => (mode === "index" ? v.toFixed(0) : `${v > 0 ? "+" : ""}${v.toFixed(Math.abs(v) < 10 ? 1 : 0)}%`)}
										tick={{ fontSize: 12, fill: "#64748b" }}
										tickLine={false}
										axisLine={false}
										width={isPhone ? 46 : 54}
										domain={["auto", "auto"]}
									/>
									<ReferenceLine
										y={baseLevel}
										stroke="#94a3b8"
										strokeDasharray="3 3"
										label={isPhone ? undefined : { value: `Start, ${formatDate(comparison.baseline)}`, position: "insideTopLeft", fontSize: 12, fill: "#64748b" }}
									/>
									{comparison.gaps.map((g) => (
										<ReferenceArea
											key={g.from}
											x1={g.shadeFrom}
											x2={g.shadeTo}
											fill="#f1f5f9"
											fillOpacity={0.9}
											stroke="none"
											ifOverflow="extendDomain"
										/>
									))}
									<Tooltip content={<ChartTooltip mode={mode} styles={styles} />} />
									{keys.map((key) => (
										<Line
											key={key}
											type="monotone"
											dataKey={key}
											stroke={styles[key].color}
											strokeDasharray={styles[key].dash}
											strokeWidth={focus === key ? 3 : 2}
											strokeOpacity={focus && focus !== key ? 0.18 : 1}
											dot={false}
											activeDot={{ r: 4 }}
											connectNulls
											isAnimationActive={false}
										/>
									))}
								</LineChart>
							</ResponsiveContainer>
						</div>
					</figure>
				)}
			</div>

			{failed.length > 0 && (
				<p className="mt-2 text-[12px] text-direction-down" role="status">
					Couldn&apos;t load {failed.map((p) => `${p.base} → ${p.quote}`).join(", ")}. The rest are shown.
				</p>
			)}

			{/* ---- legend: one row per pair, largest rise first ---- */}
			<ul className="mt-4 grid gap-2 md:grid-cols-2" aria-label="Pairs on the chart">
				{(ranked.length ? ranked.map((s) => s.key) : keys).map((key) => {
					const s = bySeries[key];
					const [b, q] = key.split("-");
					const style = styles[key];
					const value = s?.endValue;
					const tone = value > baseLevel ? "text-direction-up" : value < baseLevel ? "text-direction-down" : "text-slate-600";
					return (
						<li
							key={key}
							onMouseEnter={() => setFocus(key)}
							onMouseLeave={() => setFocus(null)}
							onFocus={() => setFocus(key)}
							onBlur={() => setFocus(null)}
							className={`group rounded-xl border px-3.5 py-3 transition-colors ${
								focus === key ? "border-slate-300 bg-slate-50" : "border-slate-200 bg-white"
							}`}
						>
							<div className="flex items-center gap-2">
								<Swatch style={style} faded={focus && focus !== key} />
								<CurrencyFlag code={b} className="h-3.5 w-5" />
								<span className="text-[14px] font-bold text-slate-900">{b}</span>
								<ArrowRightIcon aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
								<CurrencyFlag code={q} className="h-3.5 w-5" />
								<span className="text-[14px] font-bold text-slate-900">{q}</span>
								<span className={`num ml-auto text-[16px] font-bold tabular-nums ${tone}`}>
									{s ? fmtValue(value, mode) : isLoading ? "…" : "—"}
								</span>
							</div>
							{s && (
								<p className="num mt-1 text-[12px] tabular-nums text-slate-500">
									1 {b} = {fmtRate(s.endRate)} {q}
									<span className="text-slate-600"> · was {fmtRate(s.startRate, s.endRate)}</span>
									{s.recorded < s.expected && (
										<span className="text-slate-600"> · {s.recorded} of {s.expected} days recorded</span>
									)}
								</p>
							)}
							<div className="mt-2 flex items-center gap-1">
								<button
									type="button"
									onClick={() => flip(key)}
									className="pressable focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[12px] font-semibold text-slate-600 hover:bg-slate-100"
									aria-label={`Flip to ${q} → ${b}`}
								>
									<ArrowsRightLeftIcon aria-hidden="true" className="h-3.5 w-3.5" />
									Flip
								</button>
								<a
									href={pairHref(b, q, days)}
									className="focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[12px] font-semibold text-measured hover:bg-measured-soft"
								>
									Open pair
									<ArrowRightIcon aria-hidden="true" className="h-3.5 w-3.5" />
								</a>
								<button
									type="button"
									onClick={() => remove(key)}
									className="pressable focus-ring ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[12px] font-semibold text-slate-500 hover:bg-slate-100"
									aria-label={`Remove ${b} → ${q}`}
								>
									<XMarkIcon aria-hidden="true" className="h-4 w-4" />
									Remove
								</button>
							</div>
						</li>
					);
				})}
			</ul>

			{/* ---- add ---- */}
			<div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
				{suggestions.length > 0 && !full && (
					<div>
						<p className="mb-1.5 text-[12px] font-semibold text-slate-500">From your currencies</p>
						<div className="flex flex-wrap gap-2">
							{suggestions.map((p) => (
								<button
									key={seriesKey(p)}
									type="button"
									onClick={() => add(p)}
									className="pressable focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
								>
									<PlusIcon aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
									{p.base} → {p.quote}
								</button>
							))}
						</div>
					</div>
				)}
				<AddPair currencies={currencies} existing={keys} onAdd={add} disabled={full} />
			</div>

			<p className="mt-4 text-[12px] leading-relaxed text-slate-600">
				These are Ratevo&apos;s daily mid-market rates, for information only. On shaded days at least one pair has no
				rate. The line joins the days on either side, but we don&apos;t fill anything in.
			</p>
		</section>
	);
}
