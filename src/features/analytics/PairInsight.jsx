import { useEffect, useId, useRef, useState } from "react";
import { RegisterPill } from "./primitives";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { formatDate } from "../../services/dateFormat";
import {
	FIGURE_SOURCE,
	confidenceLabel,
	insightState,
	insightTokens,
} from "../../services/insightText";

/**
 * "In plain words": the AI pair summary (Ratevo Intelligence, phase 2).
 *
 * The rate card says what the rate is doing in measured figures. This card says
 * the same thing in sentences, written by a model from exactly those figures and
 * checked by the server before it gets here. It uses the `ai` register (lighter
 * blue, "AI summary" pill) so it is never mistaken for a measurement, while the
 * numbers inside it keep the deep `measured` blue, because they are measurements.
 *
 * How it arrives:
 *   1. While the request is open: a spinning spark, a status line that changes,
 *      and three shimmering lines the size of the summary, so nothing jumps.
 *   2. When the text is in AND the card is on screen: the words rise out of a
 *      soft blur one after another, ~30 ms apart, and a wash of light crosses
 *      the card once. Waiting for "on screen" matters on a phone, where the card
 *      sits below the converter and would otherwise animate unseen.
 *   3. Once the last word lands: the underline under each figure draws in, and
 *      the "Read the full breakdown" button and the disclaimer fade up.
 *
 * With reduced motion the text is simply there. The global CSS rule shortens
 * durations, but it cannot cancel per-word delays, so they are not set at all.
 */

const STAGGER_MS = 30;
const FIRST_WORD_MS = 80;
const STATUS_LINES = ["Reading the rates…", "Checking the range…", "Putting it in plain words…"];

/**
 * Group tokens into words as the reader sees them: everything between two
 * spaces. "1,369.03," is one word made of a figure and a comma. Each word is
 * one animated, inline-block span, so a line can never break between a figure
 * and the punctuation after it.
 */
function toWords(text) {
	const words = [];
	let current = [];
	for (const token of insightTokens(text)) {
		if (token.kind === "space") {
			if (current.length) words.push(current);
			current = [];
		} else {
			current.push(token);
		}
	}
	if (current.length) words.push(current);
	return words;
}

/** Words with figures styled as measured. `animate` sets each word's delay. */
function InsightText({ text, animate = false }) {
	return toWords(text).map((parts, w) => (
		<span key={w}>
			{w > 0 && " "}
			<span
				className="insight-word"
				style={animate ? { animationDelay: `${FIRST_WORD_MS + w * STAGGER_MS}ms` } : undefined}
			>
				{parts.map((part, p) =>
					part.kind === "word" ? (
						part.text
					) : (
						<span key={p} className="insight-figure" data-tip={FIGURE_SOURCE[part.kind]} tabIndex={0}>
							{part.text}
						</span>
					)
				)}
			</span>
		</span>
	));
}

/** How long the summary takes to finish arriving, so the rest can follow it. */
function revealDuration(text) {
	return FIRST_WORD_MS + toWords(text).length * STAGGER_MS + 450;
}

function Spark({ spinning }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="currentColor"
			aria-hidden="true"
			className={`h-4 w-4 shrink-0 text-ai ${spinning ? "insight-spin" : ""}`}
		>
			<path d="M12 2c.4 4.6 2.4 6.9 7 7.6-4.6.7-6.6 3-7 7.6-.4-4.6-2.4-6.9-7-7.6 4.6-.7 6.6-3 7-7.6zM19 15c.2 2 1 3 3 3.3-2 .3-2.8 1.3-3 3.3-.2-2-1-3-3-3.3 2-.3 2.8-1.3 3-3.3z" />
		</svg>
	);
}

/** Signal bars plus the reason, e.g. "High confidence · full 30 days of data". */
function Confidence({ label, shown }) {
	if (!label) return null;
	const lit = { high: 3, medium: 2, low: 1 }[label.level] ?? 0;
	const tone = label.level === "low" ? "bg-possible" : "bg-ai";
	return (
		<span
			data-confidence={label.level}
			className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold transition-all duration-500 ${
				label.level === "low" ? "text-possible" : "text-slate-500"
			} ${shown ? "translate-y-0 opacity-100" : "-translate-y-0.5 opacity-0"}`}
		>
			<span className="inline-flex items-end gap-[2px]" aria-hidden="true">
				{[5, 8, 11].map((h, i) => (
					<span
						key={h}
						className={`block w-[3px] rounded-[1px] ${i < lit ? tone : "bg-slate-200"}`}
						style={{ height: h }}
					/>
				))}
			</span>
			{label.title} · {label.reason}
		</span>
	);
}

function Thinking() {
	const [line, setLine] = useState(0);
	useEffect(() => {
		const id = setInterval(() => setLine((n) => (n + 1) % STATUS_LINES.length), 900);
		return () => clearInterval(id);
	}, []);
	return (
		<div data-insight-loading>
			<p key={line} className="insight-status text-[13px] text-slate-500">
				{STATUS_LINES[line]}
			</p>
			<div className="mt-3 space-y-2.5" aria-hidden="true">
				<span className="insight-shimmer block h-[11px] w-full rounded-md" />
				<span className="insight-shimmer block h-[11px] w-[94%] rounded-md" />
				<span className="insight-shimmer block h-[11px] w-[72%] rounded-md" />
			</div>
		</div>
	);
}

function Unavailable() {
	return (
		<div
			className="insight-rise flex items-start gap-2.5 rounded-xl border border-possible-line bg-possible-soft px-3 py-2.5"
			data-insight-unavailable
		>
			<svg
				viewBox="0 0 20 20"
				fill="none"
				stroke="currentColor"
				strokeWidth="1.8"
				aria-hidden="true"
				className="mt-px h-4 w-4 shrink-0 text-possible"
			>
				<circle cx="10" cy="10" r="7.5" />
				<path d="M10 6v4.5M10 13.5v.01" />
			</svg>
			<div>
				<p className="text-[12.5px] font-bold text-possible">
					The plain-words summary isn&apos;t available right now
				</p>
				<p className="mt-0.5 text-[12px] leading-relaxed text-possible/90">
					The figures on this page are still up to date. Check back later for the written
					summary.
				</p>
			</div>
		</div>
	);
}

function Section({ title, children }) {
	return (
		<div className="insight-section border-t border-slate-100 py-3">
			<h3 className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">
				{title}
			</h3>
			{children}
		</div>
	);
}

export default function PairInsight({ response, isLoading, error, className = "" }) {
	const state = insightState({ response, isLoading, error });
	const reducedMotion = usePrefersReducedMotion();
	const cardRef = useRef(null);
	const moreId = useId();

	const insight = response?.insight ?? null;
	// One reveal per summary. A new pair or period brings a new summary, which
	// plays again; re-renders of the same one do not.
	const revealKey = insight
		? `${response.pair}|${response.period}|${response.provenance?.generatedAt ?? ""}`
		: null;

	const [inView, setInView] = useState(false);
	const [settled, setSettled] = useState(false);
	const [open, setOpen] = useState(false);

	// A new summary starts hidden and closed again. This must run before the
	// observer effect below: effects run in order, and running it after would
	// undo an immediate reveal.
	useEffect(() => {
		setInView(false);
		setSettled(false);
		setOpen(false);
	}, [revealKey]);

	// Start the reveal only once the card is on screen. Browsers (and test
	// environments) without IntersectionObserver reveal at once.
	useEffect(() => {
		if (state !== "ready") return undefined;
		const node = cardRef.current;
		if (!node || typeof IntersectionObserver === "undefined") {
			setInView(true);
			return undefined;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					setInView(true);
					observer.disconnect();
				}
			},
			{ threshold: 0.35 }
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [state, revealKey]);

	// After the last word lands, draw the figure underlines and show the rest.
	useEffect(() => {
		if (!inView || !insight) return undefined;
		if (reducedMotion) {
			setSettled(true);
			return undefined;
		}
		const id = setTimeout(() => setSettled(true), revealDuration(insight.summary));
		return () => clearTimeout(id);
	}, [inView, insight, reducedMotion]);

	if (state === "hidden") return null;

	const days = response?.period ?? response?.measured?.selectedPeriod?.days;
	const missing = response?.measured?.coverage?.selectedPeriodMissingDays;
	const expected = response?.measured?.coverage?.selectedPeriodExpectedDays;
	const confidence = insight ? confidenceLabel(insight.confidence, days, missing, expected) : null;
	const asOf = response?.provenance?.dataAsOf ? formatDate(response.provenance.dataAsOf) : null;
	const animate = !reducedMotion;
	const fadeIn = `transition-opacity duration-700 ${settled ? "opacity-100" : "opacity-0"}`;

	const phase =
		state !== "ready" ? "" : !inView ? "insight-pending" : animate ? "insight-revealing" : "";

	return (
		<section
			ref={cardRef}
			aria-label="AI summary of this currency pair"
			aria-busy={state === "loading"}
			data-insight={state}
			className={`insight-card insight-glow relative overflow-hidden rounded-2xl ${
				inView && animate ? "insight-arrive" : ""
			} ${settled ? "insight-settled" : ""} ${phase} ${className}`}
		>
			<div className="flex flex-wrap items-center gap-2 px-5 pt-4">
				<Spark spinning={state === "loading"} />
				<h2 className="text-[13px] font-bold text-slate-900">In plain words</h2>
				<RegisterPill kind="ai">AI summary</RegisterPill>
				{/* From `lg` up the confidence moves into the side column. */}
				<span className="w-full sm:ml-auto sm:w-auto lg:hidden">
					<Confidence label={confidence} shown={inView} />
				</span>
			</div>

			{/* On a wide screen the card is the full page width, and a summary kept to
			    a readable line length used to leave the right half empty. The right
			    half now holds what a reader checks after the summary: how much to
			    trust it, how fresh the data is, and the disclaimer. On smaller screens
			    those stay in the header and the footer. */}
			<div className="px-5 pb-4 pt-2.5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:gap-10">
				<div className="min-w-0">
					{state === "loading" && <Thinking />}
					{state === "unavailable" && <Unavailable />}
					{state === "ready" && (
						<>
							<p
								key={revealKey}
								className="max-w-[68ch] text-[15px] leading-[1.65] text-slate-900 sm:text-[15.5px]"
								data-insight-summary
							>
								<InsightText text={insight.summary} animate={animate} />
							</p>

							<button
								type="button"
								onClick={() => setOpen((v) => !v)}
								aria-expanded={open}
								aria-controls={moreId}
								className={`pressable mt-3 inline-flex items-center gap-1.5 rounded-lg py-1 text-[13px] font-semibold text-ai-deep transition-opacity duration-500 ${
									settled ? "opacity-100" : "opacity-0"
								}`}
							>
								{open ? "Show less" : "Read the full breakdown"}
								<svg
									viewBox="0 0 20 20"
									fill="none"
									stroke="currentColor"
									strokeWidth="2"
									aria-hidden="true"
									className={`h-3.5 w-3.5 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
								>
									<path d="M5 8l5 5 5-5" />
								</svg>
							</button>
						</>
					)}
				</div>

				{state === "ready" && (
					<aside
						className={`hidden min-w-0 self-start border-l border-slate-100 pl-6 lg:block ${fadeIn}`}
						data-insight-aside
					>
						<Confidence label={confidence} shown={inView} />
						{asOf && (
							<p className="num mt-2 text-[11.5px] tabular-nums text-slate-400">Data as of {asOf}</p>
						)}
						<p className="mt-3 text-[11.5px] leading-relaxed text-slate-400">{insight.disclaimer}</p>
					</aside>
				)}
			</div>

			{state === "ready" && (
				/* Animating grid rows from 0fr to 1fr opens to the content's real
				   height, which a max-height trick can only guess. */
				<div
					id={moreId}
					className={`insight-more grid px-5 ${open ? "insight-more--open" : ""}`}
					aria-hidden={!open}
				>
					<div className="min-w-0 overflow-hidden" inert={open ? undefined : ""}>
						{/* Two columns from `lg` up, so each paragraph keeps a comfortable
						    line length and the breakdown is half as tall. */}
						<div className="grid pb-2 lg:grid-cols-2 lg:gap-x-10">
							<Section title="The trend, in plain words">
								<p className="text-[13.5px] leading-[1.65] text-slate-600">
									<InsightText text={insight.trendExplanation} />
								</p>
							</Section>
							<Section title="Over different periods">
								<p className="text-[13.5px] leading-[1.65] text-slate-600">
									<InsightText text={insight.performanceSummary} />
								</p>
							</Section>
							{Array.isArray(insight.keyObservations) && insight.keyObservations.length > 0 && (
								<Section title="Worth knowing">
									<ul className="space-y-2">
										{insight.keyObservations.map((obs, i) => (
											<li
												key={i}
												className="insight-observation grid grid-cols-[18px_minmax(0,1fr)] gap-2 text-[13.5px] leading-[1.55] text-slate-600"
											>
												<span
													aria-hidden="true"
													className="ml-[5px] mt-2 h-1.5 w-1.5 rounded-full bg-ai ring-[3px] ring-ai-soft"
												/>
												<span>
													<InsightText text={obs} />
												</span>
											</li>
										))}
									</ul>
								</Section>
							)}
							{insight.historicalContext ? (
								<Section title="How much history this is based on">
									<p className="text-[13.5px] leading-[1.65] text-slate-600">
										<InsightText text={insight.historicalContext} />
									</p>
								</Section>
							) : null}
						</div>
					</div>
				</div>
			)}

			{state === "ready" && (
				<footer
					className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-slate-100 px-5 py-3 text-[11.5px] leading-relaxed text-slate-400 lg:hidden ${fadeIn}`}
				>
					<p className="min-w-0 flex-[1_1_320px]">{insight.disclaimer}</p>
					{asOf && <span className="num whitespace-nowrap tabular-nums">Data as of {asOf}</span>}
				</footer>
			)}
		</section>
	);
}
