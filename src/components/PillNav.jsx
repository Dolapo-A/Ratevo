import { ArrowsRightLeftIcon, ChartBarIcon } from "@heroicons/react/24/outline";
import { ROUTES, hrefFor } from "../hooks/useHashRoute";

/**
 * The floating pill navbar: one rounded bar that stays at the top of the
 * screen while the page scrolls, with a segment per page.
 *
 * It is built to grow. Each page is one entry in the `pages` list, and when
 * there are more than fit on a narrow phone the pill scrolls sideways instead of
 * wrapping or squeezing its labels. The active segment uses the same solid blue
 * as the selected period chip, so "you are here" reads the same everywhere.
 */
const ICONS = {
	[ROUTES.home]: ArrowsRightLeftIcon,
	[ROUTES.rankings]: ChartBarIcon,
};

export default function PillNav({ pages, route }) {
	return (
		<div className="pointer-events-none sticky top-3 z-40 mb-2 mt-3 flex justify-center px-2">
			<nav
				aria-label="Pages"
				className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-gray-200 bg-white p-1 shadow-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
			>
				<a href={hrefFor(ROUTES.home)} aria-label="Ratevo home" className="shrink-0 rounded-full p-1">
					<img src="/logo.svg" alt="" className="h-7 w-7" />
				</a>
				{pages.map((p) => {
					const Icon = ICONS[p.route];
					const active = p.route === route;
					return (
						<a
							key={p.route}
							href={hrefFor(p.route)}
							aria-current={active ? "page" : undefined}
							className={`pressable flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${
								active
									? "bg-blue-500 text-white"
									: "text-slate-600 hover:bg-slate-100 active:bg-slate-200"
							}`}
						>
							{Icon && <Icon aria-hidden="true" className="h-4 w-4" />}
							{p.label}
						</a>
					);
				})}
			</nav>
		</div>
	);
}
