import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	ArrowDownIcon,
	ArrowUpIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
	ChevronUpDownIcon,
	MagnifyingGlassIcon,
} from "@heroicons/react/20/solid";
import CurrencyFlag from "../../components/CurrencyFlag";
import Picker, { currencyOptions } from "../../components/Picker";
import { useStrength } from "../../hooks/useStrength";
import { REGIONS } from "../../config/currencyRegions";
import { formatDate } from "../../services/dateFormat";
import { fmtRate } from "../../services/rateFormat";
import { SkeletonBlock } from "../../components/Skeleton";
import { HIGH_INFLATION_RULE, isHighInflation, peakInflation, quoteOrder } from "../../services/highInflation";
import {
	CATEGORIES,
	PAGE_SIZES,
	RANKING_PERIODS,
	barScale,
	barWidth,
	categoryOf,
	categoryRows,
	fmtChange,
	fmtVol,
	isExtreme,
	medianChange,
	nextSort,
	pageList,
	paginate,
	rankingEnds,
	rowHref,
} from "./rankingView";

/**
 * Currency rankings: every supported currency, ordered by how much value it
 * gained or lost against one comparison currency over a period.
 *
 * Data is /api/strength (rules: the API's docs/methodology.md §8). The headline
 * figure is the plain percentage change, not the 0-100 strength score, because
 * a percentage needs no explanation. Categories describe movement only; nothing
 * here calls a currency better or worse.
 *
 * Every row opens that currency's pair page, quoted currency-first (1 EUR in
 * USD) with the period carried in the link, so the chart there moves the same
 * way as the figure here. High-inflation currencies are the exception: they are
 * always quoted second (1 USD in NGN).
 */

/** "EUR to USD", or "USD to NGN" for a high-inflation currency. */
function rowPairWords(code, base) {
	const pair = quoteOrder(code, base);
	return `${pair.base} to ${pair.quote}`;
}

/** "Prices rose 23% in 2025", under the name in the high-inflation view. */
function inflationNote(row) {
	const peak = peakInflation(row.code);
	return peak ? `Prices rose ${peak.pct.toFixed(peak.pct < 100 ? 1 : 0)}% in ${peak.year}` : null;
}

/** A small segmented control, matching the chart's period filter. */
function Segmented({ label, options, value, onChange, size = "sm" }) {
	return (
		<div
			role="group"
			aria-label={label}
			className="flex items-stretch rounded-full border border-slate-200 bg-slate-100 p-1"
		>
			{options.map((o) => {
				const active = o.value === value;
				return (
					<button
						key={o.value}
						type="button"
						aria-pressed={active}
						onClick={() => onChange(o.value)}
						className={`pressable focus-ring min-w-[2.75rem] flex-1 whitespace-nowrap rounded-full px-3 font-bold transition-colors ${
							size === "sm" ? "py-1.5 text-xs" : "min-h-[34px] py-1.5 text-[13px]"
						} ${
							active
								? "bg-slate-900 text-white shadow-sm"
								: "text-slate-600 hover:bg-slate-200 active:bg-slate-300"
						}`}
					>
						{o.label}
					</button>
				);
			})}
		</div>
	);
}

/** The category chips: a scrollable row on a phone, wrapping on desktop. */
function CategoryBar({ value, onChange }) {
	return (
		<div
			role="group"
			aria-label="Ranking view"
			className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
		>
			{CATEGORIES.map((c) => {
				const active = c.id === value;
				return (
					<button
						key={c.id}
						type="button"
						aria-pressed={active}
						onClick={() => onChange(c.id)}
						className={`pressable focus-ring min-h-[36px] shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
							active
								? "border-measured bg-measured text-white"
								: "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
						}`}
					>
						{c.label}
					</button>
				);
			})}
		</div>
	);
}

function ChangeFigure({ changePct, className = "w-20" }) {
	const tone =
		changePct > 0 ? "text-direction-up" : changePct < 0 ? "text-direction-down" : "text-slate-500";
	return (
		<span className={`num shrink-0 text-right text-[13px] font-bold tabular-nums ${tone} ${className}`}>
			{fmtChange(changePct)}
		</span>
	);
}

/** The change as a bar either side of a centre line, plus the figure. */
function ChangeBar({ changePct, scale }) {
	const up = changePct > 0;
	const width = barWidth(changePct, scale);
	return (
		<div className="flex items-center gap-3">
			<span aria-hidden="true" className="relative hidden h-4 flex-1 rounded bg-slate-50 sm:block">
				<span className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />
				<span
					className={`absolute inset-y-0.5 rounded-sm ${up ? "bg-direction-up/30" : "bg-direction-down/25"}`}
					style={
						up
							? { left: "50%", width: `${width / 2}%` }
							: { right: "50%", width: `${width / 2}%` }
					}
				/>
			</span>
			<ChangeFigure changePct={changePct} className="ml-auto w-20" />
		</div>
	);
}

/**
 * A column header that sorts. The button carries the label and the direction;
 * `aria-sort` on the cell tells a screen reader which column is in charge.
 */
function SortHeader({ label, sortKey, sort, onSort, align = "left", className = "", hint }) {
	const active = sort && sort.key === sortKey;
	const Icon = !active ? ChevronUpDownIcon : sort.dir === "asc" ? ArrowUpIcon : ArrowDownIcon;
	const ariaSort = active ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
	if (!onSort) {
		return (
			<th scope="col" className={`py-2 font-semibold ${align === "right" ? "text-right" : ""} ${className}`}>
				{label}
			</th>
		);
	}
	return (
		<th scope="col" aria-sort={ariaSort} className={`py-1 font-semibold ${className}`}>
			<button
				type="button"
				onClick={() => onSort(sortKey)}
				title={hint}
				className={`focus-ring group inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-md px-1.5 transition-colors hover:bg-slate-100 hover:text-slate-700 ${
					align === "right" ? "float-right flex-row-reverse" : "-ml-1.5"
				} ${active ? "text-slate-800" : ""}`}
			>
				<span>{label}</span>
				<Icon
					aria-hidden="true"
					className={`h-3.5 w-3.5 ${active ? "text-measured" : "text-slate-300 group-hover:text-slate-500"}`}
				/>
			</button>
		</th>
	);
}

/**
 * Up / Down / Home / End move between row links, so the whole list can be
 * walked from the keyboard without tabbing through every row.
 */
function useRowKeys() {
	return useCallback((event) => {
		const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
		if (!keys.includes(event.key)) return;
		const links = [...event.currentTarget.querySelectorAll("a[data-row-link]")];
		const i = links.indexOf(document.activeElement);
		if (i === -1) return;
		event.preventDefault();
		const next =
			event.key === "Home"
				? 0
				: event.key === "End"
					? links.length - 1
					: Math.min(links.length - 1, Math.max(0, i + (event.key === "ArrowDown" ? 1 : -1)));
		links[next]?.focus();
		links[next]?.closest("tr,li")?.scrollIntoView?.({ block: "nearest" });
	}, []);
}

function TableSkeleton({ label }) {
	return (
		<div className="py-2" role="status" aria-live="polite">
			{label && <p className="mb-3 text-[13px] text-slate-500">{label}</p>}
			<div className="space-y-2" aria-hidden="true">
				{Array.from({ length: 8 }, (_, i) => (
					<SkeletonBlock key={i} className="h-10 w-full" />
				))}
			</div>
		</div>
	);
}

function Notice({ children }) {
	return (
		<div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-[13px] text-slate-600">
			{children}
		</div>
	);
}

const headCell = "border-b border-slate-200 bg-white/95 backdrop-blur";
const bodyCell = "border-b border-slate-100 py-2.5 group-last:border-0";

/**
 * The ranked table itself, given rows that are already filtered and ordered.
 * CurrencyRankings feeds it live data; the landing page feeds it a stored
 * snapshot, with no sorting or links.
 *
 * @param {object}   props
 * @param {Array}    props.rows
 * @param {number}   props.scale        from barScale
 * @param {string}   props.base
 * @param {string}   [props.order]      older callers: "weakest" | "strongest"
 * @param {string}   props.periodWords  "30 days"
 * @param {object}   [props.sort]       { key, dir } when the headers sort
 * @param {Function} [props.onSort]     (key) => void
 * @param {boolean}  [props.showVol]    show the volatility column
 * @param {number}   [props.period]     days, carried into row links
 * @param {string}   [props.context]    the sticky line above the headers
 * @param {Function} [props.rowNote]    (row) => a short line under the name
 */
export function RankingsTable({
	rows,
	scale,
	base,
	order = "weakest",
	periodWords,
	sort,
	onSort,
	showVol = false,
	period,
	context,
	rowNote,
}) {
	const onKeyDown = useRowKeys();
	const linked = Boolean(period);
	const orderWords = sort
		? `sorted by ${sort.key}, ${sort.dir === "asc" ? "lowest" : "highest"} first`
		: order === "weakest"
			? "weakest first"
			: "strongest first";
	const colCount = 4 + (showVol ? 1 : 0) + (linked ? 1 : 0);

	return (
		<table className="w-full table-fixed border-separate border-spacing-0 text-left">
			<caption className="sr-only">
				Currencies ranked by change in value against {base} over the last {periodWords},{" "}
				{orderWords}.{linked ? " Each row opens that currency's pair page." : ""}
			</caption>
			{/* Fixed layout takes its widths from here, so a long name truncates
			    instead of pushing the figures off a phone screen. */}
			<colgroup>
				<col className="w-11 sm:w-14" />
				<col />
				<col className="w-[6.75rem] sm:w-[40%]" />
				{showVol && <col className="w-0 sm:w-28" />}
				<col className="w-0 lg:w-60" />
				{linked && <col className="w-6 sm:w-8" />}
			</colgroup>
			<thead className="sticky top-0 z-10">
				{context && (
					<tr aria-hidden="true">
						<td
							colSpan={colCount}
							className="border-b border-slate-100 bg-white/95 py-1.5 text-[11.5px] font-semibold text-slate-500 backdrop-blur"
						>
							{context}
						</td>
					</tr>
				)}
				<tr className="text-[11px] text-slate-500">
					<SortHeader
						label="Rank"
						sortKey="rank"
						sort={sort}
						onSort={onSort}
						hint="1 is the largest rise"
						className={`w-11 pr-1 sm:w-14 ${headCell}`}
					/>
					<SortHeader
						label="Currency"
						sortKey="currency"
						sort={sort}
						onSort={onSort}
						className={`pl-2 ${headCell}`}
					/>
					<SortHeader
						label={
							<>
								Change<span className="hidden sm:inline"> vs {base}</span>
								<span className="sr-only sm:hidden"> vs {base}</span>
							</>
						}
						sortKey="change"
						sort={sort}
						onSort={onSort}
						align="right"
						className={`w-[6.75rem] text-right sm:w-[40%] ${headCell}`}
					/>
					{showVol && (
						<SortHeader
							label="Volatility"
							sortKey="volatility"
							sort={sort}
							onSort={onSort}
							align="right"
							hint="How much the daily rate moves around, scaled up to a year"
							className={`hidden w-28 pl-3 text-right sm:table-cell ${headCell}`}
						/>
					)}
					<th
						scope="col"
						className={`hidden w-60 whitespace-nowrap py-2 pl-4 text-right font-semibold lg:table-cell ${headCell}`}
					>
						1 {base} bought
					</th>
					{linked && (
						<th scope="col" className={`w-6 sm:w-8 ${headCell}`}>
							<span className="sr-only">Open</span>
						</th>
					)}
				</tr>
			</thead>
			<tbody onKeyDown={linked ? onKeyDown : undefined}>
				{rows.map((row) => {
					const href = linked ? rowHref(row.code, base, period) : null;
					return (
						<tr
							key={row.code}
							data-code={row.code}
							onClick={
								href
									? (e) => {
											// The link handles its own clicks (and new-tab clicks).
											if (e.target.closest("a")) return;
											window.location.hash = href;
										}
									: undefined
							}
							className={`group ${
								href
									? "cursor-pointer transition-colors hover:bg-slate-50 focus-within:bg-measured-soft/60"
									: ""
							}`}
						>
							<td className={`num pr-1 text-[12px] font-semibold tabular-nums text-slate-400 ${bodyCell}`}>
								{row.rank}
							</td>
							<td className={`pl-2 ${bodyCell}`}>
								<div className="flex min-w-0 items-center gap-2">
									<CurrencyFlag code={row.code} className="h-3.5 w-5" />
									{href ? (
										<a
											href={href}
											data-row-link
											aria-label={`${row.code}, ${row.name}: ${fmtChange(row.changePct)} against ${base}. Open ${rowPairWords(row.code, base)}`}
											className="focus-ring rounded text-[13.5px] font-bold text-slate-900 underline-offset-2 group-hover:underline"
										>
											{row.code}
										</a>
									) : (
										<span className="text-[13.5px] font-bold text-slate-900">{row.code}</span>
									)}
									<span className="hidden truncate text-[12px] text-slate-500 sm:inline">
										{row.name}
									</span>
								</div>
								<p className="mt-0.5 truncate pl-7 text-[11.5px] text-slate-500 sm:hidden">
									{row.name}
								</p>
								{rowNote && (
									<p className="num mt-0.5 pl-7 text-[11.5px] leading-snug tabular-nums text-slate-500">
										{rowNote(row)}
									</p>
								)}
								{isExtreme(row.changePct) && (
									<p className="mt-0.5 pl-7 text-[11px] leading-snug text-possible sm:pl-0">
										This is an unusually large move. It often comes from very high inflation or a currency being redenominated.
									</p>
								)}
							</td>
							<td className={bodyCell}>
								<ChangeBar changePct={row.changePct} scale={scale} />
								{showVol && (
									<p className="num mt-0.5 text-right text-[11px] tabular-nums text-slate-500 sm:hidden">
										Volatility {fmtVol(row.volatilityPct)}
									</p>
								)}
							</td>
							{showVol && (
								<td
									className={`num hidden pl-3 text-right text-[13px] font-semibold tabular-nums text-slate-700 sm:table-cell ${bodyCell}`}
								>
									{fmtVol(row.volatilityPct)}
								</td>
							)}
							<td
								className={`num hidden truncate whitespace-nowrap pl-4 text-right text-[12px] tabular-nums text-slate-500 lg:table-cell ${bodyCell}`}
							>
								{fmtRate(row.rateThen, row.rateNow)} → {fmtRate(row.rateNow)} {row.code}
							</td>
							{linked && (
								<td className={`pl-1 text-right ${bodyCell}`}>
									<ChevronRightIcon
										aria-hidden="true"
										className="ml-auto h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-measured"
									/>
								</td>
							)}
						</tr>
					);
				})}
			</tbody>
		</table>
	);
}

/** One end of the ranking, as a compact linked list. */
function EndList({ title, rows, base, period, empty, tone }) {
	const onKeyDown = useRowKeys();
	const Arrow = tone === "up" ? ArrowUpIcon : ArrowDownIcon;
	return (
		<section aria-label={title} className="min-w-0 rounded-xl border border-slate-200 bg-white">
			<h3
				className={`flex items-center gap-1.5 border-b border-slate-100 px-3.5 py-2.5 text-[13px] font-semibold ${
					tone === "up" ? "text-direction-up" : "text-direction-down"
				}`}
			>
				<Arrow aria-hidden="true" className="h-4 w-4" />
				{title}
			</h3>
			{rows.length === 0 ? (
				<p className="px-3.5 py-5 text-[13px] text-slate-500">{empty}</p>
			) : (
				<ol onKeyDown={onKeyDown} className="divide-y divide-slate-100">
					{rows.map((row, i) => (
						<li key={row.code} data-code={row.code}>
							<a
								href={rowHref(row.code, base, period)}
								data-row-link
								aria-label={`${row.code}, ${row.name}: ${fmtChange(row.changePct)} against ${base}. Open ${rowPairWords(row.code, base)}`}
								className="focus-ring group flex min-h-[48px] items-center gap-2.5 px-3.5 py-2 transition-colors hover:bg-slate-50 focus-visible:bg-measured-soft/60"
							>
								<span className="num w-5 shrink-0 text-right text-[12px] font-semibold tabular-nums text-slate-400">
									{i + 1}
								</span>
								<CurrencyFlag code={row.code} className="h-3.5 w-5" />
								<span className="flex min-w-0 flex-1 items-baseline gap-1.5">
									<span className="text-[13.5px] font-bold text-slate-900">{row.code}</span>
									<span className="truncate text-[12px] text-slate-500">{row.name}</span>
								</span>
								{isExtreme(row.changePct) && (
									<span
										title="This is an unusually large move. It often comes from very high inflation or a currency being redenominated."
										className="shrink-0 rounded-full bg-possible-soft px-1.5 py-0.5 text-[10.5px] font-semibold text-possible"
									>
										Unusual
									</span>
								)}
								<ChangeFigure changePct={row.changePct} className="w-auto" />
								<ChevronRightIcon
									aria-hidden="true"
									className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-measured"
								/>
							</a>
						</li>
					))}
				</ol>
			)}
		</section>
	);
}

/**
 * Page controls under the table: where you are, how many per page, and the
 * way to the next page. Sits outside the scrolling panel so it is always in
 * reach.
 */
function Pager({ info, size, onPage, onSize }) {
	const btn =
		"pressable focus-ring inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg px-2 text-[13px] font-semibold tabular-nums transition-colors";
	return (
		<nav
			aria-label="Rankings pages"
			className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 px-1 pt-3"
		>
			<p className="num text-[12.5px] tabular-nums text-slate-500" aria-live="polite">
				<b className="font-semibold text-slate-700">
					{info.from}–{info.to}
				</b>{" "}
				of {info.total}
			</p>
			<div className="flex items-center gap-1">
				<button
					type="button"
					onClick={() => onPage(info.page - 1)}
					disabled={info.page <= 1}
					aria-label="Previous page"
					className={`${btn} text-slate-600 hover:bg-slate-100`}
				>
					<ChevronLeftIcon aria-hidden="true" className="h-4 w-4" />
				</button>
				{pageList(info.page, info.pages).map((n, i) =>
					n === "…" ? (
						<span key={`gap-${i}`} aria-hidden="true" className="px-1 text-slate-400">
							…
						</span>
					) : (
						<button
							key={n}
							type="button"
							onClick={() => onPage(n)}
							aria-current={n === info.page ? "page" : undefined}
							aria-label={`Page ${n}`}
							className={`${btn} ${
								n === info.page ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
							}`}
						>
							{n}
						</button>
					)
				)}
				<button
					type="button"
					onClick={() => onPage(info.page + 1)}
					disabled={info.page >= info.pages}
					aria-label="Next page"
					className={`${btn} text-slate-600 hover:bg-slate-100`}
				>
					<ChevronRightIcon aria-hidden="true" className="h-4 w-4" />
				</button>
			</div>
			<Picker
				label="Rows per page"
				showLabel
				value={size}
				onChange={onSize}
				options={PAGE_SIZES.map((n) => ({ value: n, label: String(n) }))}
				minWidth={96}
				className="!flex-row items-center gap-2"
				labelClassName="text-[12px] font-semibold text-slate-500"
				buttonClassName="pressable-soft focus-ring flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] font-semibold tabular-nums text-slate-800 hover:border-slate-300"
			/>
		</nav>
	);
}

export default function CurrencyRankings({ currencies }) {
	const [period, setPeriod] = useState(30);
	const [base, setBase] = useState("USD");
	const [region, setRegion] = useState("all");
	const [search, setSearch] = useState("");
	const [category, setCategory] = useState("all");
	const [sign, setSign] = useState("all");
	const [includeHigh, setIncludeHigh] = useState(false);
	// null = the category's own order. A header click replaces it.
	const [sort, setSort] = useState(null);
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
	const panelRef = useRef(null);

	const cat = categoryOf(category);
	const effectiveSort = sort || cat.sort;
	const wantsVolatility = cat.needs === "volatility" || effectiveSort.key === "volatility";

	const {
		strength,
		isLoading,
		error,
		isHistoryUnavailable,
		isLoadingVolatility,
		volatilityError,
		hasVolatility,
	} = useStrength(base, period, true, { volatility: wantsVolatility });
	const periodInfo = RANKING_PERIODS.find((p) => p.days === period) || RANKING_PERIODS[2];

	const rows = useMemo(
		() => categoryRows(strength?.rows, { category, region, search, sign, sort: effectiveSort, includeHigh }),
		[strength, category, region, search, sign, effectiveSort, includeHigh]
	);
	const ends = useMemo(
		() => rankingEnds(strength?.rows, { region, search, includeHigh }),
		[strength, region, search, includeHigh]
	);
	const scale = useMemo(() => barScale(strength?.rows), [strength]);
	const pageInfo = paginate(rows, page, pageSize);
	// Typing a search or picking a region starts again from page 1.
	useEffect(() => setPage(1), [search, region]);
	// A new page starts at its top, inside the panel, without moving the page.
	const goToPage = (n) => {
		setPage(n);
		panelRef.current?.scrollTo?.({ top: 0 });
	};
	const total = strength?.rows?.filter((r) => !r.isBase).length ?? 0;
	const highCount = strength?.rows?.filter((r) => !r.isBase && isHighInflation(r.code)).length ?? 0;
	const filtered = region !== "all" || search.trim() !== "" || (category === "all" && sign !== "all");

	const baseOptionList = useMemo(
		() => (currencies ? currencyOptions(currencies) : [{ value: base, label: base, flag: base }]),
		[currencies, base]
	);
	// The median, not the mean: one currency redenominated at +9,000% would
	// otherwise make "on average, currencies rose 50%" over a year.
	const typical = useMemo(() => medianChange(strength?.rows), [strength]);
	const spansYears =
		Boolean(strength?.startDate && strength?.endDate) &&
		strength.startDate.slice(0, 4) !== strength.endDate.slice(0, 4);
	const fromDate = strength ? formatDate(strength.startDate, { long: spansYears }) : null;
	const toDate = strength ? formatDate(strength.endDate, { long: spansYears }) : null;
	const context = strength
		? `Against ${base} · last ${periodInfo.words} · ${fromDate} → ${toDate}`
		: null;

	const chooseCategory = (id) => {
		setCategory(id);
		setSort(null);
		setPage(1);
	};
	const onSort = (key) => {
		setSort(nextSort(effectiveSort, key));
		setPage(1);
	};
	const clearFilters = () => {
		setRegion("all");
		setSearch("");
		setSign("all");
	};
	// A worked example for the "how to read this" line, from the data on screen.
	const example =
		(strength?.rows || []).find((r) => !r.isBase && Number.isFinite(r.changePct) && Math.abs(r.changePct) >= 0.1 && !isExtreme(r.changePct)) ||
		null;

	return (
		<section
			aria-labelledby="rankings-title"
			className="mb-4 flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-card lg:h-[calc(100dvh-6.5rem)] lg:min-h-[600px]"
		>
			{/* ---- what this measures, against what, over when ---- */}
			<header className="mb-4 flex flex-wrap items-end justify-between gap-4">
				<div className="min-w-0">
					<h2 id="rankings-title" className="text-[13px] font-semibold uppercase tracking-[0.08em] text-slate-500">
						Currency rankings
					</h2>
					<p id="rankings-headline" className="mt-1 text-[22px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-[26px]">
						Value against{" "}
						<Picker
							label="Compared with"
							value={base}
							onChange={(v) => {
								setBase(v);
								setPage(1);
							}}
							options={baseOptionList}
							searchPlaceholder="Search currency…"
							minWidth={300}
							className="!inline-flex align-baseline"
							buttonClassName="focus-ring inline-flex items-center gap-1.5 rounded-lg border-b-2 border-dashed border-measured/50 bg-measured-soft/60 px-1.5 text-measured transition-colors hover:bg-measured-soft data-[open]:bg-measured-soft"
							renderValue={(o) => (
								<>
									<CurrencyFlag code={o?.value ?? base} className="h-[16px] w-[22px] rounded-[2px]" />
									<span>{o?.value ?? base}</span>
								</>
							)}
						/>{" "}
						<span className="text-slate-400">over the last</span> {periodInfo.words}
					</p>
					{strength && (
						<p className="mt-1.5 text-[12.5px] text-slate-500">
							Ratevo daily mid-market rates, {fromDate} to {toDate}
							{Number.isFinite(typical) && (
								<>
									{" · "}the typical currency {typical >= 0 ? "rose" : "fell"}{" "}
									<b className="num font-semibold text-slate-700">
										{fmtChange(Math.abs(typical)).replace("+", "")}
									</b>
								</>
							)}
						</p>
					)}
				</div>
				<Segmented
					label="Time period"
					size="md"
					value={period}
					onChange={(v) => {
						setPeriod(v);
						setPage(1);
					}}
					options={RANKING_PERIODS.map((p) => ({ value: p.days, label: p.label }))}
				/>
			</header>

			{/* ---- how to read it: direction made explicit, no judgement. One line
			    by default so the table gets the room; the rest opens on demand. ---- */}
			<details className="group/read mb-4 rounded-xl border border-measured-line/70 bg-measured-soft/40 px-3.5 py-2 text-[12.5px] leading-relaxed text-slate-600">
				<summary className="focus-ring flex cursor-pointer list-none items-baseline gap-2 rounded [&::-webkit-details-marker]:hidden">
					<span className="min-w-0">
						<b className="font-semibold text-slate-800">How to read this.</b> Each figure shows how much 1 unit of
						that currency has gained or lost in value, priced in {base}.
					</span>
					<span className="ml-auto shrink-0 text-[12px] font-semibold text-measured">
						<span className="group-open/read:hidden">More</span>
						<span className="hidden group-open/read:inline">Less</span>
					</span>
				</summary>
				<p className="mt-1.5">
					{example && fromDate ? (
						<>
							{example.code} {fmtChange(example.changePct)} means 1 {example.code} buys{" "}
							{fmtChange(Math.abs(example.changePct)).replace("+", "")}{" "}
							{example.changePct > 0 ? "more" : "less"} {base} than on {fromDate}.{" "}
						</>
					) : null}
					A rise or fall isn&apos;t good or bad in itself: a weaker currency helps exporters but costs
					importers. Open a row to see that pair the same way round, over the same period. High-inflation
					currencies are the exception. They open with the other currency first, so a fall here shows up there
					as a rise.
				</p>
			</details>

			<div className="mb-4 space-y-3">
				<CategoryBar value={category} onChange={chooseCategory} />

				<div className="flex flex-wrap items-end gap-3">
					<label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-[11px] font-semibold text-slate-500">
						Search
						<span className="relative">
							<MagnifyingGlassIcon
								aria-hidden="true"
								className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
							/>
							<input
								type="search"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								placeholder="Name or code, e.g. naira"
								className="focus-ring min-h-[38px] w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-[14px] text-slate-800 placeholder:text-slate-400"
							/>
						</span>
					</label>

					<Picker
						label="Region"
						showLabel
						value={region}
						onChange={setRegion}
						options={REGIONS.map((r) => ({ value: r.id, label: r.label }))}
						minWidth={200}
						className="min-w-[10rem]"
					/>

					{category === "all" && (
						<Segmented
							label="Direction"
							size="md"
							value={sign}
							onChange={(v) => {
								setSign(v);
								setPage(1);
							}}
							options={[
								{ value: "all", label: "All" },
								{ value: "up", label: "Rose" },
								{ value: "down", label: "Fell" },
							]}
						/>
					)}
				</div>

				{cat.apart && highCount > 0 && (
					<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-slate-600">
						<label className="flex min-h-[32px] cursor-pointer items-center gap-2 font-semibold text-slate-700">
							<input
								type="checkbox"
								checked={includeHigh}
								onChange={(e) => {
									setIncludeHigh(e.target.checked);
									setPage(1);
								}}
								className="focus-ring h-4 w-4 accent-measured"
							/>
							Include high-inflation currencies
						</label>
						{!includeHigh && (
							<span>
								{highCount} left out.{" "}
								<button
									type="button"
									onClick={() => chooseCategory("inflation")}
									className="focus-ring rounded font-semibold text-measured underline underline-offset-2"
								>
									See them on their own
								</button>
							</span>
						)}
					</div>
				)}
				{cat.id === "inflation" && (
					<p className="text-[12.5px] leading-relaxed text-slate-600" data-inflation-rule>
						{HIGH_INFLATION_RULE}{" "}
						High inflation doesn&apos;t always mean a falling exchange rate, so some of these may have
						risen.
					</p>
				)}
			</div>

			{/* ---- body: fills the rest of the card on a laptop, so only the rows
			    scroll and everything above stays put ---- */}
			<div className="flex min-h-0 flex-1 flex-col">
			{isLoading ? (
				<TableSkeleton />
			) : isHistoryUnavailable ? (
				<Notice>
					There isn&apos;t enough saved history to compare a full {periodInfo.words} yet.
					Try a shorter period.
				</Notice>
			) : error || !strength ? (
				<Notice>We couldn&apos;t load the rankings. Please try again in a few minutes.</Notice>
			) : cat.needs === "volatility" && isLoadingVolatility ? (
				<TableSkeleton
					label={`Measuring every day's move against ${base} over the last ${periodInfo.words}…`}
				/>
			) : cat.needs === "volatility" && volatilityError ? (
				<Notice>We couldn&apos;t measure volatility just now. Please try again in a few minutes.</Notice>
			) : category === "ends" ? (
				<div className="min-h-0 flex-1 overflow-y-auto">
					<div className="grid gap-3 md:grid-cols-2">
						<EndList
							title={`Rose most against ${base}`}
							rows={ends.top}
							base={base}
							period={period}
							tone="up"
							empty={`No currency rose against ${base} over this period.`}
						/>
						<EndList
							title={`Fell most against ${base}`}
							rows={ends.bottom}
							base={base}
							period={period}
							tone="down"
							empty={`No currency fell against ${base} over this period.`}
						/>
					</div>
					<p className="mt-3 text-[12px] text-slate-500">
						The 10 largest moves each way
						{filtered ? ` among ${ends.total} matching currencies` : ""}.{" "}
						<button
							type="button"
							onClick={() => chooseCategory("all")}
							className="focus-ring rounded font-semibold text-measured underline underline-offset-2"
						>
							See all {total}
						</button>
					</p>
				</div>
			) : (
				<>
					{(cat.id === "stable" || cat.id === "volatile") && strength.volatility && (
						<p className="mb-2 text-[12px] leading-relaxed text-slate-500">
							Volatility is how much a currency&apos;s daily rate against {base} moves around, scaled up to a
							year. The pair page uses the same measure.{" "}
							{cat.id === "stable" && (
								<>0% means we recorded no change at all, usually because the currency is pegged to {base}.  </>
							)}
							We have rates for {strength.volatility.datesRecorded} of {strength.volatility.expectedDates} days.
							Missing days are left out and never filled in.
						</p>
					)}
					{rows.length === 0 ? (
						<Notice>
							No currencies match {search.trim() ? <>“{search.trim()}”</> : "this filter"}
							{cat.sign ? ` among the ${cat.label.toLowerCase()}` : ""}.{" "}
							<button
								type="button"
								onClick={clearFilters}
								className="font-semibold text-measured underline underline-offset-2"
							>
								Clear filters
							</button>
						</Notice>
					) : (
						<div
							ref={panelRef}
							tabIndex={-1}
							className="max-h-[70dvh] min-h-0 flex-1 overflow-auto overscroll-contain rounded-xl border border-slate-200 px-1.5 outline-none sm:px-3 lg:max-h-none"
						>
						<RankingsTable
							rows={pageInfo.rows}
							scale={scale}
							base={base}
							periodWords={periodInfo.words}
							sort={effectiveSort}
							onSort={onSort}
							showVol={wantsVolatility || hasVolatility}
							period={period}
							context={context}
							rowNote={category === "inflation" ? inflationNote : undefined}
						/>
						</div>
					)}
					{wantsVolatility && isLoadingVolatility && (
						<p className="mt-2 text-[12px] text-slate-500" role="status">
							Measuring volatility…
						</p>
					)}

					{rows.length > 0 && (
						<div className="mt-3">
							<Pager
								info={pageInfo}
								size={pageSize}
								onPage={goToPage}
								onSize={(n) => {
									setPageSize(n);
									goToPage(1);
								}}
							/>
						</div>
					)}
				</>
			)}
			</div>

			{strength && (
				<p className="mt-2 shrink-0 text-[11px] leading-relaxed text-slate-400">
					{category !== "ends" && (filtered || cat.id !== "all")
						? `${rows.length} of ${total} currencies shown. `
						: ""}
					These are mid-market rates, for information only. Your bank or money app will give you a different rate.
				</p>
			)}
		</section>
	);
}
