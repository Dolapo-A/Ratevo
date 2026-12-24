import { useState } from "react";
import { fmtPoints, pointsInWords, scoreParts, windowPhrase } from "../../services/plainLanguage";
import { pctSign } from "../../services/percentFormat";

/**
 * What each part adds to or takes from the Trend Score's starting 50.
 *
 * It used to print each part's own 0 to 100 score, so a steady fall read
 * "Steadiness 3" beside "Day-to-day moves have been small". Points carry the sign
 * the reader needs, and they add up to the score printed next to them.
 *
 * Used by the app's full picture and by the landing page.
 */

/** The most any part can move the score: 30% of 50. All four bars share this scale. */
const MAX_POINTS = 15;

/** Grows left or right from zero. The side and the printed sign carry the direction, so colour isn't needed. */
function PointsBar({ points }) {
	const half = (Math.min(Math.abs(points), MAX_POINTS) / MAX_POINTS) * 50;
	return (
		<span className="relative block h-2.5 rounded-full bg-slate-100">
			<span
				data-points-bar={points < 0 ? "left" : "right"}
				className={`absolute inset-y-0 transition-[width] duration-700 ease-out motion-reduce:transition-none ${
					points < 0 ? "rounded-l-full bg-direction-down" : "rounded-r-full bg-direction-up"
				}`}
				style={{ width: `${half}%`, [points < 0 ? "right" : "left"]: "50%" }}
			/>
			<span className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-slate-500" />
		</span>
	);
}

export default function ScoreParts({ analytics, base, quote }) {
	const [showMethod, setShowMethod] = useState(false);
	const { parts, total } = scoreParts(analytics, base, quote);
	if (parts.length === 0) return null;
	const days = analytics.range?.days ?? analytics.period ?? 30;
	const score = analytics.score;

	return (
		<>
			<p className="mt-1 text-[13px] leading-snug text-slate-600">
				Every score starts at 50. These four parts push it up or down.
			</p>
			<ul className="mt-2 divide-y divide-dashed divide-slate-200">
				{parts.map((p) => {
					const sign = pctSign(p.points, 1);
					return (
						<li key={p.key} className="py-2.5" data-factor={p.key}>
							<span className="sr-only">
								{`${p.name}, ${pointsInWords(p.points)}.${p.status ? ` ${p.status}` : ""}`}
							</span>
							<div aria-hidden="true">
								<div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_44px] items-center gap-3">
									<span className="min-w-0 text-[13px] font-semibold text-slate-700">
										{p.name}
										<span className="ml-1.5 font-normal text-slate-500">{p.weightPct}%</span>
									</span>
									<PointsBar points={p.points} />
									<span
										className={`num text-right text-[13px] font-bold tabular-nums ${
											sign > 0 ? "text-direction-up" : sign < 0 ? "text-direction-down" : "text-slate-600"
										}`}
									>
										{fmtPoints(p.points)}
									</span>
								</div>
								{p.status && <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{p.status}</p>}
							</div>
						</li>
					);
				})}
			</ul>
			<p
				data-score-sum
				className="num border-t border-slate-300 pt-2.5 text-[13.5px] font-semibold tabular-nums text-slate-900"
			>
				<span aria-hidden="true">{`50 to start, ${fmtPoints(total)} from these four parts = ${score}`}</span>
				<span className="sr-only">{`50 to start, ${pointsInWords(total)} from these four parts, makes ${score}.`}</span>
			</p>
			<button
				type="button"
				onClick={() => setShowMethod((v) => !v)}
				aria-expanded={showMethod}
				className="pressable focus-ring mt-2 rounded-lg py-1 text-[13px] font-semibold text-measured underline underline-offset-2"
			>
				{showMethod ? "Hide how we calculate the score" : "How we calculate the score"}
			</button>
			{showMethod && (
				<div className="mt-2 text-[13px] leading-relaxed text-slate-600">
					<div className="num rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-slate-700">
						points = weight × (part score − 50)
					</div>
					<p className="mt-2">
						We give each part a score from 0 to 100 using the rates for the {windowPhrase(days)}. A part scores 50
						when the rate has no clear direction, and goes above or below that depending on which way it moved. Its
						points are how far it is from 50, times its weight: 30% for how far it moved, 25% for change of pace, 25%
						for direction and 20% for steadiness. The weights never change, so the same rates always give the same
						score. We round each figure for display after adding them up, so the points can look 0.1 or so out. This
						is method version {analytics.scoreDetail?.version || "1.0.0"}.
					</p>
				</div>
			)}
		</>
	);
}
