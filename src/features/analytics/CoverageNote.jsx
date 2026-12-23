import { formatDate } from "../../services/dateFormat";

/**
 * Which views the history does not support yet, and why.
 *
 * Every window the engine returns as null is one it declined to estimate. Saying
 * so keeps the empty period chips from looking broken. It sits inside "About
 * this data" rather than beside the answers, because it explains the data
 * rather than the rate.
 */
export default function CoverageNote({ analytics }) {
	const coverage = analytics?.coverage;
	if (!coverage) return null;

	const change = analytics?.change || {};
	const missing = Object.entries(change)
		.filter(([, value]) => value === null)
		.map(([key]) => analytics.changeLabel?.[key] || key);

	const since = formatDate(coverage.first, { long: true });

	return (
		<div className="space-y-1.5" data-coverage>
			<p>
				{`We've recorded rates for this pair once a day since ${since}, ${coverage.available} ${
					coverage.available === 1 ? "day" : "days"
				} so far, and we add a new one every day.`}
			</p>
			{missing.length > 0 && (
				<p>
					The {missing.join(", ")} {missing.length === 1 ? "view needs" : "views need"} more history
					than that, so {missing.length === 1 ? "it's" : "they're"} hidden until then. We
					don’t estimate the missing part.
				</p>
			)}
		</div>
	);
}
