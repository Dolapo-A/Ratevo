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
		return <p data-missing-days>We have a rate for every day we&apos;ve tracked this pair.</p>;
	}

	const n = days.length;

	return (
		<div data-missing-days>
			<p>
				We&apos;re missing rates for {n} {n === 1 ? "day" : "days"}. The figures leave
				{n === 1 ? " that day" : " those days"} out, and we don’t guess what the rate was.{" "}
				<button
					type="button"
					onClick={() => setExpanded((v) => !v)}
					className="pressable font-bold text-possible underline underline-offset-2"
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
							className="num rounded-md border border-possible-line bg-white px-2 py-1 text-[11px] font-semibold text-possible"
						>
							{formatDate(iso, { long: true })}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
