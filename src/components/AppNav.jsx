import { ChartBarIcon, HomeIcon, PresentationChartLineIcon } from "@heroicons/react/24/outline";
import { ROUTES, hrefFor } from "../hooks/useHashRoute";
import { useAuth } from "../auth/useAuth";
import { clearPendingAction } from "../services/pendingAction";

/**
 * The app's navigation: a top bar on wider screens and a tab bar along the
 * bottom of a phone, where the thumb already is.
 *
 * Both list the same pages from one array, so they can't drift apart. The
 * active page is a solid dark pill on desktop and the brand blue on the tab bar.
 */
const ICONS = {
	[ROUTES.home]: HomeIcon,
	[ROUTES.rankings]: ChartBarIcon,
	[ROUTES.compare]: PresentationChartLineIcon,
};

function DataDate({ asOf }) {
	if (!asOf) return null;
	return (
		<span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[13px] text-slate-600 max-[389px]:px-2.5 max-[389px]:text-[12.5px]">
			<span aria-hidden="true" className="h-2 w-2 rounded-full bg-direction-up max-[389px]:hidden" />
			Rates for {asOf}
			<span className="hidden text-slate-500 lg:inline">· updated once a day</span>
		</span>
	);
}

/**
 * Sign in, or the signed-in account. Shown in the top bar on every screen size
 * (the phone tab bar keeps to the main pages). Hidden while the saved session is
 * still being read, so it never flashes "Sign in" at someone who is signed in,
 * and hidden entirely when accounts aren't configured.
 */
function AccountLink({ route }) {
	const { status, user } = useAuth();
	if (status !== "signedIn" && status !== "signedOut") return null;
	const active = route === ROUTES.account;

	if (status === "signedOut") {
		return (
			<a
				href={hrefFor(ROUTES.account)}
				// Signing in from here is just signing in: nothing is saved with it.
				onClick={clearPendingAction}
				aria-current={active ? "page" : undefined}
				className="pressable focus-ring whitespace-nowrap rounded-full border border-slate-300 bg-white px-4 py-1.5 text-[14px] font-semibold text-slate-800 hover:bg-slate-100 max-[389px]:px-3"
			>
				Sign in
			</a>
		);
	}

	const initial = (user?.email || "?").trim().charAt(0).toUpperCase();
	return (
		<a
			href={hrefFor(ROUTES.account)}
			aria-current={active ? "page" : undefined}
			aria-label={`Your account, signed in as ${user?.email ?? "you"}`}
			title={user?.email}
			className="pressable focus-ring flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-[14px] font-medium text-slate-700 hover:bg-slate-100"
		>
			<span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-[13px] font-semibold text-white">
				{initial}
			</span>
			Account
		</a>
	);
}

export default function AppNav({ pages, route, asOf }) {
	return (
		<>
			<header className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 pb-2 pt-4">
				<div className="flex items-center gap-6">
					<a
						href={hrefFor(ROUTES.home)}
						className="focus-ring flex items-center gap-2.5 rounded-xl text-slate-900"
						aria-label="Ratevo, go to Today"
					>
						<img src="/logo.svg" alt="" className="h-8 w-8" />
						<span className="text-[19px] font-bold tracking-tight">Ratevo</span>
					</a>
					<nav aria-label="Pages" className="hidden items-center gap-1 md:flex">
						{pages.map((p) => {
							const active = p.route === route;
							return (
								<a
									key={p.route}
									href={hrefFor(p.route)}
									aria-current={active ? "page" : undefined}
									className={`pressable focus-ring rounded-full px-4 py-2 text-[14.5px] font-medium ${
										active
											? "bg-slate-900 text-white"
											: "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
									}`}
								>
									{p.label}
								</a>
							);
						})}
					</nav>
				</div>
				<div className="flex items-center gap-2">
					<DataDate asOf={asOf} />
					<AccountLink route={route} />
				</div>
			</header>

			<nav
				aria-label="Pages"
				className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white/90 px-2 pb-[max(env(safe-area-inset-bottom),10px)] pt-1 backdrop-blur-md md:hidden"
			>
				{pages.map((p) => {
					const Icon = ICONS[p.route];
					const active = p.route === route;
					return (
						<a
							key={p.route}
							href={hrefFor(p.route)}
							aria-current={active ? "page" : undefined}
							className={`pressable focus-ring flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[12px] font-semibold ${
								active ? "text-measured" : "text-slate-600"
							}`}
						>
							{Icon && <Icon aria-hidden="true" className={`h-6 w-6 transition-transform duration-200 ${active ? "scale-105" : ""}`} />}
							{p.label}
						</a>
					);
				})}
			</nav>
		</>
	);
}
