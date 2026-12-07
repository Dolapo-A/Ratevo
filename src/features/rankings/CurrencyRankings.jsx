import { useMemo, useState } from "react";
import CurrencyFlag from "../../components/CurrencyFlag";
import { useStrength } from "../../hooks/useStrength";
import { REGIONS } from "../../config/currencyRegions";
import { formatDate } from "../../services/dateFormat";
import formatRate from "../../services/rateFormatter";
import { SkeletonBlock } from "../../components/Skeleton";
import {
	RANKING_PERIODS,
	barScale,
	barWidth,
	fmtChange,
	isExtreme,
	medianChange,
	viewRows,
} from "./rankingView";

/**
 * Currency rankings: every supported currency, ordered by how much value it
 * gained or lost against one comparison currency over a period.
 *
 * Data is /api/strength. The headline figure is the plain percentage change,
 * not the 0-100 strength score, because a percentage needs no explanation.
 */

const INITIAL_ROWS = 20;

/** A small segmented control, matching the chart's period filter. */
function Segmented({ label, options, value, onChange }) {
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
						className={`pressable min-w-[3rem] flex-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
							active
								? "bg-blue-500 text-white"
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

/** The change as a bar either side of a centre line, plus the figure. */
function ChangeBar({ changePct, scale }) {
	const up = changePct > 0;
	const width = barWidth(changePct, scale);
	const tone = up
		? "text-direction-up"
		: changePct < 0
			? "text-direction-down"
			: "text-slate-500";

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
			<span className={`num w-20 shrink-0 text-right text-[13px] font-bold tabular-nums ${tone}`}>
				{fmtChange(changePct)}
			</span>
		</div>
	);
}

function TableSkeleton() {
	return (
		<div className="space-y-2 py-2" aria-hidden="true">
			{Array.from({ length: 8 }, (_, i) => (
				<SkeletonBlock key={i} className="h-9 w-full" />
			))}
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

/**
 * The ranked table itself, given rows that are already filtered and ordered.
 * CurrencyRankings feeds it live data; the landing page feeds it a stored
 * snapshot.
 */
export function RankingsTable({ rows, scale, base, order = "weakest", periodWords }) {
	return (
			<table className="w-full border-collapse text-left">
				<caption className="sr-only">
					Currencies ranked by change in value against {base} over the last{" "}
					{periodWords}, {order === "weakest" ? "weakest" : "strongest"} first.
				</caption>
				<thead>
					<tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-400">
						<th scope="col" className="w-10 py-2 pr-2 text-right font-semibold" title="1 is the strongest">
							Rank
						</th>
						<th scope="col" className="py-2 pl-2 font-semibold">
							Currency
						</th>
						<th scope="col" className="py-2 text-right font-semibold">
							Change against {base}
						</th>
						<th scope="col" className="hidden py-2 pl-4 text-right font-semibold md:table-cell">
							1 {base} bought
						</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row.code} className="border-b border-slate-100 last:border-0" data-code={row.code}>
							<td className="num py-2 pr-2 text-right text-[12px] font-semibold tabular-nums text-slate-400">
								{row.rank}
							</td>
							<td className="py-2 pl-2">
								<div className="flex min-w-0 items-center gap-2">
									<CurrencyFlag code={row.code} className="h-3.5 w-5" />
									<span className="text-[13px] font-bold text-slate-900">{row.code}</span>
									<span className="hidden truncate text-[12px] text-slate-500 sm:inline">
										{row.name}
									</span>
								</div>
								<p className="mt-0.5 truncate pl-7 text-[11px] text-slate-500 sm:hidden">
									{row.name}
								</p>
								{isExtreme(row.changePct) && (
									<p className="mt-0.5 pl-7 text-[11px] leading-snug text-possible sm:pl-0">
										Unusually large move, often from very high inflation or a currency
										being redenominated.
									</p>
								)}
							</td>
							<td className="py-2 sm:w-[45%]">
								<ChangeBar changePct={row.changePct} scale={scale} />
							</td>
							<td className="num hidden whitespace-nowrap py-2 pl-4 text-right text-[12px] tabular-nums text-slate-500 md:table-cell">
								{formatRate(row.rateThen)} → {formatRate(row.rateNow)} {row.code}
							</td>
						</tr>
					))}
				</tbody>
			</table>
	);
}

export default function CurrencyRankings({ currencies }) {
	const [period, setPeriod] = useState(30);
	const [base, setBase] = useState("USD");
	const [region, setRegion] = useState("all");
	const [search, setSearch] = useState("");
	// The ask was "worst to best", so weakest comes first by default.
	const [order, setOrder] = useState("weakest");
	const [showAll, setShowAll] = useState(false);

	const { strength, isLoading, error, isHistoryUnavailable } = useStrength(base, period);
	const periodInfo = RANKING_PERIODS.find((p) => p.days === period) || RANKING_PERIODS[1];

	const rows = useMemo(
		() => viewRows(strength?.rows, { region, search, order }),
		[strength, region, search, order]
	);
	const scale = useMemo(() => barScale(strength?.rows), [strength]);
	const shown = showAll ? rows : rows.slice(0, INITIAL_ROWS);
	const total = strength?.rows?.filter((r) => !r.isBase).length ?? 0;
	const filtered = region !== "all" || search.trim() !== "";

	const baseOptions = currencies ? Object.keys(currencies).sort() : [base];
	// The median, not the mean: one currency redenominated at +9,000% would
	// otherwise make "on average, currencies rose 50%" over a year.
	const typical = useMemo(() => medianChange(strength?.rows), [strength]);
	const spansYears =
		Boolean(strength?.startDate && strength?.endDate) &&
		strength.startDate.slice(0, 4) !== strength.endDate.slice(0, 4);

	const clearFilters = () => {
		setRegion("all");
		setSearch("");
	};

	return (
		<section
			aria-labelledby="rankings-title"
			className="mb-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
		>
			<header className="mb-4">
				<h2 id="rankings-title" className="text-lg font-semibold tracking-tight text-slate-900">
					Currency rankings
				</h2>
				<p className="mt-1 text-[13px] leading-relaxed text-slate-500">
					Which currencies gained or lost the most value against {base} over the last{" "}
					{periodInfo.words}. A currency that gained buys more {base} today than it did at
					the start of the period. One that lost buys less.
				</p>
			</header>

			{/* ---- filters ---- */}
			<div className="mb-4 flex flex-wrap items-end gap-3">
				<Segmented
					label="Time period"
					value={period}
					onChange={(v) => {
						setPeriod(v);
						setShowAll(false);
					}}
					options={RANKING_PERIODS.map((p) => ({ value: p.days, label: p.label }))}
				/>

				<label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
					Compared with
					<select
						value={base}
						onChange={(e) => setBase(e.target.value)}
						className="focus-ring rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] font-semibold text-slate-800"
					>
						{baseOptions.map((code) => (
							<option key={code} value={code}>
								{code}
							</option>
						))}
					</select>
				</label>

				<label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
					Region
					<select
						value={region}
						onChange={(e) => setRegion(e.target.value)}
						className="focus-ring rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] font-semibold text-slate-800"
					>
						{REGIONS.map((r) => (
							<option key={r.id} value={r.id}>
								{r.label}
							</option>
						))}
					</select>
				</label>

				<label className="flex min-w-[10rem] flex-1 flex-col gap-1 text-[11px] font-semibold text-slate-500">
					Search
					<input
						type="search"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Name or code, e.g. naira"
						className="focus-ring rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] text-slate-800 placeholder:text-slate-400"
					/>
				</label>

				<Segmented
					label="Order"
					value={order}
					onChange={setOrder}
					options={[
						{ value: "weakest", label: "Weakest first" },
						{ value: "strongest", label: "Strongest first" },
					]}
				/>
			</div>

			{/* ---- body ---- */}
			{isLoading ? (
				<TableSkeleton />
			) : isHistoryUnavailable ? (
				<Notice>
					There isn&apos;t enough saved history to compare a full {periodInfo.words} yet.
					Try a shorter period.
				</Notice>
			) : error || !strength ? (
				<Notice>Rankings couldn&apos;t load right now. Please try again shortly.</Notice>
			) : (
				<>
					<p className="mb-2 text-[12px] leading-relaxed text-slate-500">
						{Number.isFinite(typical) && (
							<>
								The typical currency {typical >= 0 ? "rose" : "fell"}{" "}
								<b className="num font-semibold text-slate-700">
									{fmtChange(Math.abs(typical)).replace("+", "")}
								</b>{" "}
								against {base}.{" "}
							</>
						)}
						Compares Ratevo&apos;s daily rates on{" "}
						{formatDate(strength.startDate, { long: spansYears })} and{" "}
						{formatDate(strength.endDate, { long: spansYears })}.
					</p>

					{rows.length === 0 ? (
						<Notice>
							No currencies match {search.trim() ? <>“{search.trim()}”</> : "this filter"}.{" "}
							<button
								type="button"
								onClick={clearFilters}
								className="font-semibold text-measured underline underline-offset-2"
							>
								Clear filters
							</button>
						</Notice>
					) : (
						<RankingsTable rows={shown} scale={scale} base={base} order={order} periodWords={periodInfo.words} />
					)}

					{rows.length > INITIAL_ROWS && (
						<div className="mt-3 text-center">
							<button
								type="button"
								onClick={() => setShowAll((v) => !v)}
								className="pressable rounded-lg px-3 py-1.5 text-[13px] font-semibold text-measured hover:bg-measured-soft"
							>
								{showAll ? "Show fewer" : `Show all ${rows.length}`}
							</button>
						</div>
					)}

					<p className="mt-3 text-[11px] leading-relaxed text-slate-400">
						{filtered ? `${rows.length} of ${total} currencies shown. ` : ""}
						Mid-market rates, for information only. The rate a bank or money app gives
						you will differ.
					</p>
				</>
			)}
		</section>
	);
}
