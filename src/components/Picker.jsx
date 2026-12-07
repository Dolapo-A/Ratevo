import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckIcon, ChevronDownIcon, MagnifyingGlassIcon } from "@heroicons/react/20/solid";
import CurrencyFlag from "./CurrencyFlag";

/**
 * The one dropdown in Ratevo, in place of the operating system's <select>.
 *
 * Grown out of the converter's currency picker (CurrencyModal), but it opens
 * as a popover anchored to its button rather than as a full-screen sheet: the
 * list appears where you clicked, with a search field on top for long lists,
 * and each currency row shows its flag, code and name.
 *
 * Behaviour, following the WAI-ARIA combobox / listbox patterns:
 *   - The button says what it is and what is chosen ("Region, All regions").
 *   - Opening moves focus into the search field (or the list); arrow keys,
 *     Home/End and Page Up/Down move the highlight; Enter picks; Escape or Tab
 *     closes and hands focus back to the button.
 *   - Without a search field, typing a letter jumps to the next option that
 *     starts with it, as a native select does.
 *   - Clicking outside closes it.
 *
 * Rendered into <body> for the same reason as CurrencyModal: the converter is
 * a size container in a sticky column and the rankings table scrolls in its
 * own panel, and either would clip or trap a popover opened in place. From
 * <body> it is positioned against the viewport, follows its button on scroll
 * and resize, and opens upwards when there is no room below.
 *
 * @param {object}   props
 * @param {string}   props.label        what the control chooses ("Region")
 * @param {*}        props.value
 * @param {Function} props.onChange     (value) => void
 * @param {Array<{value: *, label: string, sub?: string, flag?: string}>} props.options
 *                   `flag` is a currency code; rows with one show its flag
 * @param {boolean}  [props.showLabel]  print `label` above the button
 * @param {boolean}  [props.searchable] defaults to more than 8 options
 * @param {string}   [props.searchPlaceholder]
 * @param {Function} [props.renderValue] (option) => node, the button's content
 * @param {string}   [props.className]  wrapper classes
 * @param {string}   [props.buttonClassName] replaces the button's look
 * @param {number}   [props.minWidth]   popover width floor in px (default 260)
 * @param {string}   [props.name]       submits the value with a surrounding form
 */
export default function Picker({
	label,
	value,
	onChange,
	options,
	showLabel = false,
	searchable,
	searchPlaceholder,
	renderValue,
	className = "",
	buttonClassName,
	labelClassName = "text-[11px] font-semibold text-slate-500",
	minWidth = 260,
	name,
	disabled = false,
}) {
	const uid = useId();
	const labelId = `${uid}-label`;
	const valueId = `${uid}-value`;
	const listId = `${uid}-list`;
	const optionId = (i) => `${uid}-opt-${i}`;

	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [active, setActive] = useState(0);
	const [place, setPlace] = useState(null);

	const buttonRef = useRef(null);
	const popRef = useRef(null);
	const searchRef = useRef(null);
	const listRef = useRef(null);
	const typeahead = useRef({ text: "", at: 0 });

	const list = options || [];
	const canSearch = searchable ?? list.length > 8;
	const selectedIndex = list.findIndex((o) => o.value === value);
	const current = list[selectedIndex] || null;

	const shown = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return list;
		// Best matches first: "na" puts NAD (code) and Naira (a word in the
		// name) ahead of currencies that only contain "na" somewhere.
		const rank = (o) => {
			const code = String(o.label).toLowerCase();
			const words = `${code} ${String(o.sub || "").toLowerCase()}`;
			if (code === q) return 0;
			if (code.startsWith(q)) return 1;
			if (words.split(/[\s-]+/).some((w) => w.startsWith(q))) return 2;
			if (words.includes(q) || String(o.value).toLowerCase().includes(q)) return 3;
			return -1;
		};
		return list
			.map((o, i) => ({ o, i, r: rank(o) }))
			.filter((x) => x.r >= 0)
			.sort((a, b) => a.r - b.r || a.i - b.i)
			.map((x) => x.o);
	}, [list, query]);

	// ---- open / close ---------------------------------------------------

	const close = useCallback((refocus = true) => {
		setOpen(false);
		setQuery("");
		if (refocus) buttonRef.current?.focus();
	}, []);

	const openList = () => {
		if (disabled) return;
		setActive(Math.max(0, selectedIndex));
		setOpen(true);
	};

	const pick = (option) => {
		if (!option) return;
		if (option.value !== value) onChange(option.value);
		close();
	};

	// ---- placement: under the button, or above it when there is no room ----

	const measure = useCallback(() => {
		const btn = buttonRef.current;
		if (!btn) return;
		const r = btn.getBoundingClientRect();
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const gap = 6;
		const margin = 8;
		const width = Math.min(Math.max(r.width, minWidth), vw - margin * 2);
		const left = Math.min(Math.max(margin, r.left), vw - width - margin);
		const below = vh - r.bottom - gap - margin;
		const above = r.top - gap - margin;
		const want = 360;
		const up = below < Math.min(want, 240) && above > below;
		const maxHeight = Math.max(160, Math.min(want, up ? above : below));
		const next = {
			left,
			width,
			maxHeight,
			...(up ? { bottom: vh - r.top + gap } : { top: r.bottom + gap }),
			up,
		};
		// Only re-render when something actually moved.
		setPlace((prev) =>
			prev &&
			prev.left === next.left &&
			prev.width === next.width &&
			prev.maxHeight === next.maxHeight &&
			prev.top === next.top &&
			prev.bottom === next.bottom
				? prev
				: next
		);
	}, [minWidth]);

	useLayoutEffect(() => {
		if (!open) return undefined;
		measure();
		// Capture: the rankings panel scrolls on its own, not just the window.
		window.addEventListener("scroll", measure, true);
		window.addEventListener("resize", measure);
		// The page can also move under an open list without any scroll, e.g.
		// when data arrives and pushes the button down. Re-check once a frame.
		let frame = 0;
		const follow = () => {
			measure();
			frame = requestAnimationFrame(follow);
		};
		frame = requestAnimationFrame(follow);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", measure, true);
			window.removeEventListener("resize", measure);
		};
	}, [open, measure]);

	// Focus moves in on open: the search field, or the list itself.
	useEffect(() => {
		if (!open || !place) return;
		(canSearch ? searchRef.current : listRef.current)?.focus({ preventScroll: true });
	}, [open, place, canSearch]);

	// Clicking anywhere else closes it, without stealing that click's focus.
	useEffect(() => {
		if (!open) return undefined;
		const onDown = (e) => {
			if (popRef.current?.contains(e.target) || buttonRef.current?.contains(e.target)) return;
			close(false);
		};
		document.addEventListener("pointerdown", onDown);
		return () => document.removeEventListener("pointerdown", onDown);
	}, [open, close]);

	// Keep the highlighted row in view.
	useEffect(() => {
		if (!open) return;
		document.getElementById(optionId(active))?.scrollIntoView?.({ block: "nearest" });
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open, active, place]);

	// A new search starts at the top of what matches.
	useEffect(() => {
		if (query) setActive(0);
	}, [query]);

	// ---- keys -------------------------------------------------------------

	const onKeyDown = (e) => {
		const last = shown.length - 1;
		switch (e.key) {
			case "ArrowDown":
				e.preventDefault();
				setActive((i) => Math.min(last, i + 1));
				return;
			case "ArrowUp":
				e.preventDefault();
				setActive((i) => Math.max(0, i - 1));
				return;
			case "PageDown":
				e.preventDefault();
				setActive((i) => Math.min(last, i + 8));
				return;
			case "PageUp":
				e.preventDefault();
				setActive((i) => Math.max(0, i - 8));
				return;
			case "Home":
				if (canSearch && query) return; // let the caret move in the field
				e.preventDefault();
				setActive(0);
				return;
			case "End":
				if (canSearch && query) return;
				e.preventDefault();
				setActive(last);
				return;
			case "Enter":
				e.preventDefault();
				pick(shown[active]);
				return;
			case "Escape":
				e.preventDefault();
				e.stopPropagation();
				close();
				return;
			case "Tab":
				close(false);
				return;
			default:
				break;
		}
		// Type-to-jump when there is no search field, like a native select.
		if (!canSearch && e.key.length === 1 && /\S/.test(e.key)) {
			const now = Date.now();
			const t = typeahead.current;
			t.text = now - t.at < 700 ? t.text + e.key.toLowerCase() : e.key.toLowerCase();
			t.at = now;
			const from = t.text.length > 1 ? active : active + 1;
			for (let k = 0; k < shown.length; k++) {
				const i = (from + k) % shown.length;
				if (String(shown[i].label).toLowerCase().startsWith(t.text)) {
					setActive(i);
					break;
				}
			}
		}
	};

	const onButtonKeyDown = (e) => {
		if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
			e.preventDefault();
			openList();
		}
	};

	// ---- render -------------------------------------------------------------

	const defaultButton =
		"pressable-soft focus-ring flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-left text-[13px] font-semibold text-slate-800 transition-colors hover:border-slate-300";

	const popover =
		open && place && typeof document !== "undefined"
			? createPortal(
					<div
						ref={popRef}
						style={{
							position: "fixed",
							left: place.left,
							width: place.width,
							top: place.top,
							bottom: place.bottom,
						}}
						className={`z-[60] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_12px_32px_-8px_rgba(15,23,42,0.25),0_2px_6px_rgba(15,23,42,0.06)] motion-safe:animate-[pickerIn_140ms_cubic-bezier(0.2,0,0.2,1)] ${
							place.up ? "origin-bottom" : "origin-top"
						}`}
					>
						{canSearch && (
							<div className="relative border-b border-slate-100">
								<MagnifyingGlassIcon
									aria-hidden="true"
									className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
								/>
								<input
									ref={searchRef}
									type="text"
									role="combobox"
									aria-expanded="true"
									aria-controls={listId}
									aria-autocomplete="list"
									aria-activedescendant={shown.length ? optionId(active) : undefined}
									aria-label={`Search ${label.toLowerCase()}`}
									value={query}
									onChange={(e) => setQuery(e.target.value)}
									onKeyDown={onKeyDown}
									placeholder={searchPlaceholder || `Search ${label.toLowerCase()}…`}
									autoComplete="off"
									spellCheck={false}
									className="w-full bg-transparent py-2.5 pl-9 pr-3 text-[14px] text-slate-900 outline-none placeholder:text-slate-400"
								/>
							</div>
						)}
						<ul
							ref={listRef}
							id={listId}
							role="listbox"
							aria-label={label}
							tabIndex={canSearch ? -1 : 0}
							aria-activedescendant={!canSearch && shown.length ? optionId(active) : undefined}
							onKeyDown={canSearch ? undefined : onKeyDown}
							style={{ maxHeight: place.maxHeight - (canSearch ? 44 : 0) }}
							className="overflow-y-auto overscroll-contain py-1 outline-none [scrollbar-width:thin]"
						>
							{shown.length === 0 ? (
								<li className="px-3 py-5 text-center text-[13px] text-slate-500" role="presentation">
									Nothing matches “{query}”.
								</li>
							) : (
								shown.map((o, i) => {
									const selected = o.value === value;
									const highlighted = i === active;
									return (
										<li
											key={String(o.value)}
											id={optionId(i)}
											role="option"
											aria-selected={selected}
											onPointerMove={() => setActive(i)}
											onClick={() => pick(o)}
											className={`mx-1 flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-[14px] ${
												highlighted ? "bg-slate-100" : ""
											}`}
										>
											{o.flag && <CurrencyFlag code={o.flag} className="h-[15px] w-[21px] rounded-[2px]" />}
											<span className="min-w-0 flex-1 truncate">
												<span className={`font-semibold ${selected ? "text-measured" : "text-slate-900"}`}>
													{o.label}
												</span>
												{o.sub && <span className="ml-2 text-[13px] text-slate-500">{o.sub}</span>}
											</span>
											{selected && <CheckIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-measured" />}
										</li>
									);
								})
							)}
						</ul>
					</div>,
					document.body
				)
			: null;

	return (
		<div className={`flex min-w-0 flex-col gap-1 ${className}`}>
			<span id={labelId} className={showLabel ? labelClassName : "sr-only"}>
				{label}
			</span>
			<button
				ref={buttonRef}
				type="button"
				disabled={disabled}
				aria-haspopup="listbox"
				aria-expanded={open}
				aria-controls={open ? listId : undefined}
				aria-labelledby={`${labelId} ${valueId}`}
				onClick={() => (open ? close() : openList())}
				onKeyDown={onButtonKeyDown}
				className={buttonClassName ?? defaultButton}
				data-open={open || undefined}
			>
				<span id={valueId} className="flex min-w-0 flex-1 items-center gap-2">
					{renderValue ? (
						renderValue(current)
					) : (
						<>
							{current?.flag && <CurrencyFlag code={current.flag} className="h-[14px] w-[19px] rounded-[2px]" />}
							<span className="truncate">{current?.label ?? "Choose"}</span>
							{current?.sub && <span className="truncate font-normal text-slate-500">{current.sub}</span>}
						</>
					)}
				</span>
				<ChevronDownIcon
					aria-hidden="true"
					className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
				/>
			</button>
			{name && <input type="hidden" name={name} value={value ?? ""} />}
			{popover}
		</div>
	);
}

/** Options for a currency picker: flag, code, and name. */
export function currencyOptions(names) {
	return Object.keys(names || {})
		.sort()
		.map((code) => {
			const entry = names[code];
			const n = typeof entry === "string" ? entry : entry?.name;
			return { value: code, label: code, sub: n || undefined, flag: code };
		});
}
