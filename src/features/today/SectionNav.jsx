/**
 * The three sections of the pair view on a phone or tablet (backlog item 5).
 *
 *   Overview              the rate, the converter and the chart: the quick check
 *   Analysis              the AI summary, the full picture and what changed
 *   Data & methodology    source, coverage, missing days and the method
 *
 * A phone can't carry the desktop workspace's density, and stacking all of it
 * made one long scroll. Splitting it into three sections keeps the quick check
 * on the first screen without adding pages: everything stays at the same
 * address, and switching is instant because nothing is refetched.
 *
 * Hidden from `lg` up, where the workspace shows every section at once.
 */
const SECTIONS = [
	{ id: "overview", label: "Overview" },
	{ id: "analysis", label: "Analysis" },
	{ id: "data", label: "Data", midLabel: "Data & method", fullLabel: "Data & methodology" },
];

export default function SectionNav({ value, onChange }) {
	return (
		<nav
			aria-label="Sections of this pair"
			className="sticky top-0 z-30 -mx-4 border-b border-slate-200/80 bg-slate-50/85 px-4 py-2 backdrop-blur-md lg:hidden"
		>
			<div className="flex rounded-full border border-slate-200 bg-white p-1 shadow-card">
				{SECTIONS.map((s) => {
					const active = s.id === value;
					return (
						<button
							key={s.id}
							type="button"
							aria-current={active ? "true" : undefined}
							aria-controls={`section-${s.id}`}
							onClick={() => onChange(s.id)}
							className={`pressable focus-ring min-h-[40px] flex-1 whitespace-nowrap rounded-full px-2 text-[13.5px] font-semibold transition-colors duration-200 ${
								active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
							}`}
						>
							{s.fullLabel ? (
								<>
									<span className="min-[400px]:hidden">{s.label}</span>
									<span className="hidden min-[400px]:inline sm:hidden">{s.midLabel}</span>
									<span className="hidden sm:inline">{s.fullLabel}</span>
								</>
							) : (
								s.label
							)}
						</button>
					);
				})}
			</div>
		</nav>
	);
}
