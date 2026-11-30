import { formatDate, spansYearBoundary } from "../../services/dateFormat";
import { fmtRate } from "../../services/rateFormat";

/**
 * The low and the high, each with its value and the day it happened.
 *
 * "1,345.47 – 1,380.14" on its own does not say which end is which, or whether
 * the low was last Tuesday or three weeks ago. Each end here carries its word,
 * its figure and its date, and sits at its own end of the track above it, so
 * the layout reads with no colour at all.
 */

function Extreme({ label, value, date, align }) {
	return (
		<div className={`min-w-0 ${align === "right" ? "text-right" : ""}`} data-extreme-label={label}>
			<span className="block text-[13px] leading-tight text-slate-600">
				<span className="font-semibold text-slate-800">{label}</span>{" "}
				<span className="num tabular-nums">{fmtRate(value)}</span>
			</span>
			<span className="block whitespace-nowrap text-[12.5px] leading-tight text-slate-500">
				{formatDate(date)}
			</span>
		</div>
	);
}

export default function RangeExtremes({ range }) {
	const lowDate = range?.lowDate ?? null;
	const highDate = range?.highDate ?? null;

	// A window that never moved has no low day and no high day. The engine sends
	// null rather than a substituted date, and this shows nothing rather than
	// inventing one.
	if (!range || !lowDate || !highDate) return null;

	const boundary = spansYearBoundary(lowDate, highDate);

	return (
		<div className="mt-2 flex items-start justify-between gap-3" data-range-extremes>
			<Extreme label="Low" value={range.low} date={lowDate} align="left" />
			<Extreme label="High" value={range.high} date={highDate} align="right" />
			{boundary && <span className="sr-only">This range spans more than one calendar year.</span>}
		</div>
	);
}
