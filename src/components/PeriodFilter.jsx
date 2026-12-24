import { PERIODS } from "../config/periods";
import { chipLabel, notReadyYet, spanPhrase } from "../services/plainLanguage";
import { pctSign } from "../services/percentFormat";

/**
 * The chart's period filter — a segmented control, and the single control for
 * both the chart and the analytics panel.
 *
 * Each option carries the change for its own window beneath the label, so the
 * control also answers "what did this period do?" without a second lookup. The
 * numbers come from the analytics response's `change` map, which the engine
 * populates for every window on every request — so all of them are shown
 * whatever period is selected, and nothing here recomputes a percentage.
 *
 * A window the engine could not measure reads as a dash rather than 0%, and the
 * reason is on the title. That is the same rule the rest of the panel follows.
 * While the figures load (`status="loading"`) or if they failed there is no reason
 * to give, so a loading window shows a placeholder and a failed one a plain dash.
 *
 * Options come from src/config/periods.js so this component and the analytics
 * can never disagree about what "90D" means.
 */
function PeriodFilter({ value, onchange, change, base, quote, status = "loaded", available }) {
	if (value === undefined || value === null || !onchange) return null;

	return (
		<div
			role="group"
			aria-label="Chart period"
			className="flex w-full items-stretch rounded-full border border-slate-200 bg-slate-100 p-1 sm:w-auto sm:shrink-0"
		>
			{PERIODS.map((option) => {
				const days = option.analyticsDays;
				const label = chipLabel(option.label);
				const pct = change?.[days];
				// Compared on historyDays because that is what the caller holds.
				// 24H is historyDays 0 — a legitimate value, not an absent one, which
				// is why the guard above checks for null rather than falsiness.
				const isActive = option.historyDays === value;

				const hasPct = pct !== null && pct !== undefined && Number.isFinite(pct);
				const sign = pctSign(pct);

				// On the selected segment the percentage sits on a solid blue field,
				// where the usual direction colours have too little contrast to be
				// worth reading. The selection itself already carries the meaning.
				// On the selected segment the percentage sits on a solid blue field,
				// where the usual direction colours have too little contrast to be
				// worth reading. The selection itself already carries the meaning.
				const pctTone = isActive
					? "text-blue-100"
					: !hasPct
						? "text-slate-400"
						: sign > 0
							? "text-direction-up"
							: sign < 0
								? "text-direction-down"
								: "text-slate-500";

				const span = spanPhrase(days);
				const unavailable = hasPct || status !== "loaded" ? undefined : notReadyYet(days, available);
				const described =
					hasPct && base && quote
						? sign === 0
							? `${base} is about level with ${quote} over ${span === "day" ? "the last day" : `the last ${span}`}`
							: `${base} is ${sign > 0 ? "up" : "down"} ${Math.abs(pct).toFixed(2)}% against ${quote} over ${span === "day" ? "the last day" : `the last ${span}`}`
						: undefined;

				return (
					<button
						key={option.analyticsDays}
						type="button"
						aria-pressed={isActive}
						onClick={() => onchange(option.historyDays)}
						title={unavailable || described}
						className={`pressable flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-full px-1 py-1.5 text-[10px] font-bold uppercase tracking-wide transition-colors sm:min-w-[3.75rem] sm:flex-none sm:px-2.5 sm:text-xs ${
							isActive
								? "bg-blue-500 text-white"
								: "text-slate-600 hover:bg-slate-200 active:bg-slate-300"
						}`}
					>
						<span className="leading-tight">{label}</span>
						<span
							className={`num text-[9.5px] font-bold leading-tight tabular-nums sm:text-[10px] ${pctTone}`}
						>
							{hasPct
								? `${sign > 0 ? "↑ " : sign < 0 ? "↓ " : ""}${Math.abs(pct).toFixed(2)}%`
								: status === "loading"
									? <span aria-hidden="true" className={`inline-block h-2 w-7 rounded-full align-middle ${isActive ? "bg-blue-300" : "bg-slate-300"}`} />
									: "—"}
						</span>
					</button>
				);
			})}
		</div>
	);
}

export default PeriodFilter;
