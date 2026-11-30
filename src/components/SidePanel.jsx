import { useEffect, useRef } from "react";
import { ArrowsRightLeftIcon, ChartBarIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { ROUTES, hrefFor } from "../hooks/useHashRoute";

/**
 * The left side panel: where the app's pages are listed.
 *
 * It opens over the page from the menu button and closes with its own close
 * button, a click on the dimmed page behind it, the Escape key, or by choosing
 * a page. Focus moves into the panel when it opens and back to the menu button
 * when it closes, so keyboard users never lose their place.
 */
export default function SidePanel({ open, onClose, route, pages, returnFocusTo }) {
	const closeRef = useRef(null);

	useEffect(() => {
		if (!open) return undefined;
		closeRef.current?.focus();
		const onKey = (e) => {
			if (e.key === "Escape") onClose();
		};
		document.addEventListener("keydown", onKey);
		const trigger = returnFocusTo?.current;
		return () => {
			document.removeEventListener("keydown", onKey);
			trigger?.focus?.();
		};
	}, [open, onClose, returnFocusTo]);

	const icons = { [ROUTES.home]: ArrowsRightLeftIcon, [ROUTES.rankings]: ChartBarIcon };

	return (
		<div aria-hidden={!open} className={open ? "" : "pointer-events-none"}>
			<div
				data-testid="side-panel-backdrop"
				onClick={onClose}
				className={`fixed inset-0 z-40 bg-slate-900/30 transition-opacity duration-200 motion-reduce:transition-none ${
					open ? "opacity-100" : "opacity-0"
				}`}
			/>
			<aside
				id="side-panel"
				role="dialog"
				aria-modal="true"
				aria-label="Menu"
				inert={open ? undefined : ""}
				className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl transition-transform duration-200 motion-reduce:transition-none ${
					open ? "translate-x-0" : "-translate-x-full"
				}`}
			>
				<div className="flex items-center justify-between border-b border-gray-200 px-4 py-4">
					<img src="/logo.svg" alt="Ratevo" className="h-7" />
					<button
						ref={closeRef}
						type="button"
						onClick={onClose}
						aria-label="Close menu"
						className="pressable-soft rounded-full p-2 text-gray-500 hover:bg-gray-100"
					>
						<XMarkIcon className="h-5 w-5" />
					</button>
				</div>
				<nav aria-label="Pages" className="flex flex-col gap-1 p-3">
					{pages.map((p) => {
						const Icon = icons[p.route];
						const active = p.route === route;
						return (
							<a
								key={p.route}
								href={hrefFor(p.route)}
								onClick={onClose}
								aria-current={active ? "page" : undefined}
								className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium ${
									active ? "bg-blue-50 text-blue-600" : "text-gray-700 hover:bg-gray-50"
								}`}
							>
								{Icon && <Icon className="h-5 w-5 shrink-0" />}
								{p.label}
							</a>
						);
					})}
				</nav>
			</aside>
		</div>
	);
}
