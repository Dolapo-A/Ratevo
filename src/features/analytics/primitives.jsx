import { useEffect, useId, useState } from "react";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { pctSign } from "../../services/percentFormat";


/**
 * Shared primitives for the analytics surfaces.
 *
 * These encode the two rules the rest of the panel relies on:
 *
 *   1. Measured values are numeric and carry the MEASURED register pill.
 *   2. A window the engine could not measure renders as an em dash with a
 *      tooltip explaining why. Never as 0, never blank, never omitted —
 *      because a missing figure that looks like a real one is a fabricated one.
 */

/** The register pill. The only sanctioned way to label a kind of statement. */
export function RegisterPill({ kind = "measured", children }) {
	const styles = {
		measured: "bg-measured-soft text-measured",
		ai: "bg-ai-soft text-ai-ink",
		evidence: "bg-evidence-soft text-evidence",
		possible: "bg-possible-soft text-possible",
	};
	const dot = {
		measured: "bg-measured",
		ai: "bg-ai",
		evidence: "bg-evidence",
		possible: "bg-possible",
	};
	return (
		<span
			className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${styles[kind]}`}
		>
			<span className={`h-[2.5px] w-[2.5px] rounded-full ${dot[kind]}`} />
			{children}
		</span>
	);
}

/** Small uppercase label used for field names and column heads. */
export function FieldLabel({ children, className = "" }) {
	return (
		<span
			className={`block text-[12px] font-bold uppercase tracking-[.08em] text-slate-500 ${className}`}
		>
			{children}
		</span>
	);
}

/**
 * A value the engine measured, or an honest absence.
 *
 * `value === null` is a real state and it has a real explanation, so it is
 * rendered as a dash with the reason attached rather than silently dropped.
 */
export function MeasuredValue({ value, unavailableReason = "Not enough history yet", className = "" }) {
	if (value === null || value === undefined) {
		return (
			<span
				className={`text-slate-600 ${className}`}
				title={unavailableReason}
				aria-label={unavailableReason}
			>
				—
			</span>
		);
	}
	return <span className={className}>{value}</span>;
}

/** Signed percentage with a direction colour. Colour is never the only signal. */
export function ChangeValue({ value, digits = 2, unavailableReason }) {
	if (value === null || value === undefined) {
		return <MeasuredValue value={null} unavailableReason={unavailableReason} />;
	}
	const sign = pctSign(value, digits);
	const tone = sign > 0 ? "text-direction-up" : sign < 0 ? "text-direction-down" : "text-slate-600";
	return (
		<span className={`num font-bold tabular-nums ${tone}`}>
			{sign !== 0 && <span aria-hidden="true">{sign > 0 ? "↑ " : "↓ "}</span>}
			{Math.abs(value).toFixed(digits)}%
		</span>
	);
}

/** A labelled measured figure, the unit the panel is built from. */
export function MeasuredRow({ label, value, unavailableReason, valueClassName = "" }) {
	return (
		<div className="flex items-baseline justify-between gap-4 py-1.5">
			<span className="text-[12.5px] text-slate-500">{label}</span>
			<MeasuredValue
				value={value}
				unavailableReason={unavailableReason}
				className={`num text-[12.5px] font-bold tabular-nums text-slate-900 ${valueClassName}`}
			/>
		</div>
	);
}

/** The card every analytics surface sits in. */
export function AnalyticsCard({ title, note, pill = null, children, className = "", action }) {
	return (
		<section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-card ${className}`}>
			{(title || action) && (
				<header className="mb-4 flex items-center gap-3">
					{title && <h3 className="text-[15px] font-bold text-slate-900">{title}</h3>}
					{note && <span className="text-[12px] text-slate-600">{note}</span>}
					{pill && (
						<div className="ml-auto">
							<RegisterPill kind={pill}>{pill === "measured" ? "Measured" : pill}</RegisterPill>
						</div>
					)}
					{action}
				</header>
			)}
			{children}
		</section>
	);
}

/**
 * A tap-friendly definition: an ⓘ button that opens one or two sentences.
 *
 * Hover-only `title` tooltips do not exist on phones, which is where most
 * currency checks happen, so every definition a reader needs sits behind a real
 * button that works with a tap, a click or the keyboard.
 */
export function InfoTip({ label, children, className = "" }) {
	const [open, setOpen] = useState(false);
	const id = useId();

	// Escape closes it wherever the focus is, so a reader who has tabbed on doesn't
	// have to find the button again.
	useEffect(() => {
		if (!open) return undefined;
		const onKey = (e) => {
			if (e.key === "Escape") setOpen(false);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [open]);

	return (
		<span className={`inline ${className}`}>
			<button
				type="button"
				aria-expanded={open}
				aria-controls={id}
				aria-label={open ? `Hide: what is ${label}?` : `What is ${label}?`}
				onClick={() => setOpen((v) => !v)}
				className="pressable-soft focus-ring relative ml-1 inline-grid h-4 w-4 place-items-center rounded-full align-[-3px] normal-case leading-none tracking-normal text-slate-500 before:absolute before:-inset-3.5 before:content-[''] hover:text-slate-700"
			>
				{/* 16px to look at, 44px to press: the ::before pads the target. */}
				<InformationCircleIcon aria-hidden="true" className="h-4 w-4" />
			</button>
			{open && (
				<span
					id={id}
					role="note"
					className="mt-1.5 block rounded-lg bg-slate-50 px-2.5 py-2 text-[12px] font-normal normal-case leading-snug tracking-normal text-slate-600"
				>
					{children}
				</span>
			)}
		</span>
	);
}
