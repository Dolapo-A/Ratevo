import {
	anomaliesInView,
	severityName,
	unusualDaySentence,
	windowPhrase,
} from "../../services/plainLanguage";

/**
 * Unusual days: single days that moved several times more than this pair
 * normally does, measured against its own previous two months.
 *
 * Only days inside the period on screen are listed, so "1 day in the last 30"
 * never includes a day from October. It renders nothing when there are none,
 * because a permanent "no unusual days" panel teaches people to stop reading it.
 */

export default function AnomalyList({ analytics }) {
	const anomalies = anomaliesInView(analytics);
	if (!anomalies.length) return null;

	const base = analytics.base;
	const quote = analytics.quote;
	const days = analytics.range?.days ?? analytics.period;
	const recent = [...anomalies].reverse().slice(0, 3);
	const n = anomalies.length;

	return (
		<div>
			<h3 className="text-[15px] font-bold text-slate-900">Unusual days</h3>
			<p className="mt-0.5 text-[13px] text-slate-600">
				{n} {n === 1 ? "day" : "days"} in the {windowPhrase(days)} moved much more than normal.
			</p>

			<ul className="mt-3 space-y-3">
				{recent.map((a) => (
					<li key={`${a.date}-${a.pct}`} className="flex items-start gap-2.5">
						<span aria-hidden="true" className="pt-0.5 text-[13px] font-bold text-possible">
							{a.pct >= 0 ? "↑" : "↓"}
						</span>
						<p className="min-w-0 text-[13.5px] leading-snug text-slate-800">
							{unusualDaySentence(a, base, quote)}
							<span
								className={`ml-1.5 inline-block rounded px-1.5 py-0.5 text-[11.5px] font-semibold ${
									a.severity === "high"
										? "bg-possible-soft text-possible"
										: "bg-slate-100 text-slate-600"
								}`}
							>
								{severityName(a.severity)}
							</span>
						</p>
					</li>
				))}
			</ul>

			<p className="mt-3 text-[12.5px] leading-relaxed text-slate-500">
				We spot these from the rate alone, so we can&apos;t say what caused them. They&apos;re
				marked on the chart.
			</p>
		</div>
	);
}
