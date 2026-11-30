import { FEATURES } from "../../config/features";
import { AnalyticsCard } from "./primitives";
import { useState } from "react";
import { NoteSkeleton, WhatChangedSkeleton } from "../../components/Skeleton";
import AnomalyList from "./AnomalyList";
import { anomaliesInView } from "../../services/plainLanguage";
import WhatChanged from "./WhatChanged";
import CoverageNote from "./CoverageNote";
import MissingDays from "./MissingDays";

/**
 * The analytics panel — composed from independently flagged pieces.
 *
 * Every child is a separate, tested component behind its own flag, so a release
 * is a one-line environment change rather than a code change. If nothing is
 * enabled the panel renders nothing at all, including no empty shell, so the
 * converter looks exactly as it did before any of this shipped.
 */

/**
 * Everything about where the numbers come from, in one place and folded away.
 *
 * Coverage, missing days and the method used to sit beside the answers with the
 * same weight. They matter for trust, but they are for the reader who goes
 * looking, not the first read.
 */
function AboutThisData({ analytics }) {
	const [open, setOpen] = useState(false);
	const version = analytics?.scoreDetail?.version || analytics?.version;

	return (
		<section className="rounded-xl border border-possible-line bg-possible-soft" data-about-data>
			<button
				type="button"
				onClick={() => setOpen((v) => !v)}
				aria-expanded={open}
				className="pressable-soft flex w-full items-center gap-2 px-3 py-2.5 text-left active:opacity-80"
			>
				<span className="text-[12px] font-bold text-possible">About this data</span>
				<span className="ml-auto text-[11px] font-bold text-possible/70">
					{open ? "Hide" : "Show"}
				</span>
			</button>
			{open && (
				<div className="space-y-2 px-3 pb-3 text-[11.5px] leading-relaxed text-possible/90">
					<p>
						These are mid-market rates from ExchangeRate-API: the midpoint between buying and
						selling prices, recorded once a day. Banks and money transfer services usually give you
						less than this.
					</p>
					{FEATURES.COVERAGE && <CoverageNote analytics={analytics} />}
					{FEATURES.MISSING_DAYS && <MissingDays analytics={analytics} />}
					{version && (
						<p className="text-possible/80">
							Figures calculated by Ratevo&apos;s analytics, method version {version}.
						</p>
					)}
				</div>
			)}
		</section>
	);
}

export default function AnalyticsPanel({ analytics, isLoading }) {
	const enabled = Object.values(FEATURES).some(Boolean);

	if (!enabled) return null;

	const showAnomalies = FEATURES.ANOMALIES && anomaliesInView(analytics).length > 0;

	return (
		<div className="space-y-4">
			{/* The rate card is not here: it sits above the converter in App.jsx. */}
			<div className="grid gap-4 md:grid-cols-2">
				{FEATURES.WHAT_CHANGED && (
					<AnalyticsCard>
						{isLoading ? (
							<WhatChangedSkeleton />
						) : analytics ? (
							<WhatChanged analytics={analytics} />
						) : null}
					</AnalyticsCard>
				)}

				{showAnomalies && (
					<AnalyticsCard>
						<AnomalyList analytics={analytics} />
					</AnalyticsCard>
				)}
			</div>

			{(FEATURES.COVERAGE || FEATURES.MISSING_DAYS) &&
				(analytics ? <AboutThisData analytics={analytics} /> : <NoteSkeleton lines={2} />)}
		</div>
	);
}
