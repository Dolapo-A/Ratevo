import { useState } from "react";
import { formatDate } from "../../services/dateFormat";

/**
 * Days we could not record a rate.
 *
 * Every window is counted in calendar days, so a missing day matters. The
 * figures skip these days rather than guess them, and this says which ones.
 */
export default function MissingDays({ analytics }) {
	const coverage = analytics?.coverage;
	const days = coverage?.missingDays || [];
	const [expanded, setExpanded] = useState(false);

	if (!coverage) return null;

	if (!days.length) {
		return <p data-missing-days>No days are missing from our records for this pair.</p>;
	}

	const n = days.length;

	return (
		<div data-missing-days>
			<p>
				We&apos;re missing rates for {n} {n === 1 ? "day" : "days"} in our records. The figures skip
				{n === 1 ? " that day" : " those days"} rather than guess them.{" "}
				<button
					type="button"
					onClick={() => setExpanded((v) => !v)}
					className="pressable font-semibold text-measured underline underline-offset-2"
					aria-expanded={expanded}
				>
					{expanded ? "Hide dates" : n === 1 ? "Show the date" : `Show the ${n} dates`}
				</button>
			</p>

			{expanded && (
				<ul className="mt-2 flex flex-wrap gap-1.5">
					{days.map((iso) => (
						<li
							key={iso}
							className="num rounded-md border border-slate-200 bg-white px-2 py-1 text-[12.5px] font-semibold text-slate-700"
						>
							{formatDate(iso, { long: true })}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
