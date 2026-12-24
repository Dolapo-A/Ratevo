import { FEATURES } from "../../config/features";
import { AnalyticsCard } from "./primitives";
import { useEffect, useId, useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { WhatChangedSkeleton } from "../../components/Skeleton";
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
 * "Data & methodology": where the numbers come from, in one place.
 *
 * Source, how windows are counted, coverage, missing days and the method
 * version matter for trust, but they are for the reader who goes looking, not
 * the first read. So this card is the quietest on the page: no shadow, a tinted
 * ground, and on a wide screen it starts folded (progressive disclosure,
 * backlog item 5). On a phone it is the whole of the "Data & methodology"
 * section, so it starts open there.
 */
export function DataAndMethodology({ analytics, defaultOpen = false }) {
	const [open, setOpen] = useState(defaultOpen);
	const contentId = useId();
	const version = analytics?.scoreDetail?.version || analytics?.version;
	const days = analytics?.range?.days ?? analytics?.period;

	useEffect(() => setOpen(defaultOpen), [defaultOpen]);

	return (
		<section
			aria-labelledby={`${contentId}-title`}
			className="rounded-[20px] border border-slate-200 bg-slate-100/60"
			data-about-data
		>
			<h2 id={`${contentId}-title`} className="m-0">
				<button
					type="button"
					onClick={() => setOpen((v) => !v)}
					aria-expanded={open}
					aria-controls={contentId}
					className="pressable-soft focus-ring flex min-h-[52px] w-full items-center gap-3 rounded-[20px] px-4 text-left sm:px-6"
				>
					<span className="text-[15px] font-bold tracking-tight text-slate-900">Data & methodology</span>
					<span className="hidden text-[12.5px] text-slate-500 sm:inline">Where the rates come from and how we do the maths</span>
					<ChevronDownIcon
						aria-hidden="true"
						className={`ml-auto h-4 w-4 text-slate-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
					/>
				</button>
			</h2>
			{open && (
				<div id={contentId} className="grid gap-x-10 gap-y-4 px-4 pb-5 text-[13px] leading-relaxed text-slate-600 sm:px-6 md:grid-cols-2">
					<div className="space-y-2">
						<h3 className="text-[13px] font-semibold text-slate-900">Source</h3>
						<p>
							We use mid-market rates from ExchangeRate-API, recorded once a day. The mid-market rate is the
							midpoint between buying and selling prices, and banks and money transfer services usually give
							you less than that.
						</p>
						<h3 className="pt-1 text-[13px] font-semibold text-slate-900">How periods are counted</h3>
						<p>
							We count calendar days back from the latest rate we have
							{Number.isFinite(days) && days > 1 ? `, so the ${days}-day view covers ${days + 1} dates` : ""}. The
							chart, the figures and the AI summary all use the same dates.
						</p>
						<p>
							A period only shows once our first rate for the pair is at least that many days older than the
							latest one. A day we missed in between stays a gap and doesn’t hide the period.
						</p>
						{version && (
							<p className="text-slate-500">
								Ratevo works out these figures and the Ratevo Trend Score itself, using method version {version}.
								The same rates always give the same figures.
							</p>
						)}
					</div>
					<div className="space-y-2">
						<h3 className="text-[13px] font-semibold text-slate-900">Coverage</h3>
						{FEATURES.COVERAGE && <CoverageNote analytics={analytics} />}
						{FEATURES.MISSING_DAYS && <MissingDays analytics={analytics} />}
					</div>
				</div>
			)}
		</section>
	);
}

export default function AnalyticsPanel({ analytics, isLoading }) {
	const enabled = Object.values(FEATURES).some(Boolean);

	// Without analytics the page says why in one place, not in every card.
	if (!enabled || (!analytics && !isLoading)) return null;

	const showAnomalies = FEATURES.ANOMALIES && anomaliesInView(analytics).length > 0;

	return (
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
	);
}
