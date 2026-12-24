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

function Extreme({ label, value, rate, date, align }) {
	return (
		<div className={`min-w-0 ${align === "right" ? "text-right" : ""}`} data-extreme-label={label}>
			<span className="block text-[12px] leading-tight text-slate-600">
				<span className="font-semibold text-slate-700">{label}</span>{" "}
				<span className="num tabular-nums">{fmtRate(value, rate)}</span>
			</span>
			{date ? (
				<span className="block whitespace-nowrap text-[12px] leading-tight text-slate-600">
					{formatDate(date)}
				</span>
			) : null}
		</div>
	);
}

/**
 * `showDates={false}` keeps the low and high figures but drops every date,
 * for places such as the landing page whose stored figures would otherwise
 * carry a date that goes out of date. `rate` is today's rate, which sets the
 * decimals of both ends.
 */
export default function RangeExtremes({ range, rate = null, coverageWindow = null, showDates = true }) {
	const lowDate = range?.lowDate ?? null;
	const highDate = range?.highDate ?? null;

	// A window that never moved has no low day and no high day. The engine sends
	// null rather than a substituted date, and this shows nothing rather than
	// inventing one.
	if (!range || !lowDate || !highDate) return null;

	const boundary = spansYearBoundary(lowDate, highDate);

	return (
		<>
			<div className="mt-2 flex items-start justify-between gap-3" data-range-extremes>
				<Extreme label="Low" value={range.low} rate={rate} date={showDates ? lowDate : null} align="left" />
				<Extreme label="High" value={range.high} rate={rate} date={showDates ? highDate : null} align="right" />
				{showDates && boundary && <span className="sr-only">This range spans more than one calendar year.</span>}
			</div>
			{showDates && <WindowDates coverageWindow={coverageWindow} />}
		</>
	);
}

/**
 * The exact dates a window covers, and how many of them carry a rate.
 *
 * "30-day low, 3 Nov" next to a chart that starts on 7 Nov reads as a
 * contradiction. Printing the window ("6 Nov – 6 Dec") beside the extremes lets
 * a reader check that the low sits inside it, and the recorded count says up
 * front that some days are missing rather than leaving it for the data notes.
 * Takes `coverage.window` from /api/analytics; renders nothing without it.
 */
export function WindowDates({ coverageWindow: w }) {
	if (!w?.from || !w?.to) return null;
	const long = spansYearBoundary(w.from, w.to);
	const dates = `${formatDate(w.from, { long })} – ${formatDate(w.to, { long })}`;
	const counted =
		Number.isFinite(w.recordedDays) && Number.isFinite(w.expectedDays)
			? ` · ${w.recordedDays} of ${w.expectedDays} days recorded`
			: "";
	return (
		<p className="mt-1.5 text-[12px] leading-tight text-slate-600" data-window-dates>
			<span className="num tabular-nums">{dates}</span>
			{counted}
		</p>
	);
}
