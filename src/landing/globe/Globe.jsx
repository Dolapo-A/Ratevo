import { useEffect, useMemo, useRef, useState } from "react";
import { geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";
import CurrencyFlag from "../../components/CurrencyFlag";
import { fmtChange } from "../../features/rankings/rankingView";
import { fmtRate } from "../../services/rateFormat";
import { CURRENCY_LOCATIONS } from "../data/currencyLocations";
import { findPair } from "../snapshot";
import { dragRotation, easeOutCubic, isFacing, lerpRotation, rotationForPair } from "./geo";

/**
 * The currency globe: an orthographic SVG drawn with d3-geo, so the same
 * markup prerenders (crawlers and no-JS visitors see a still globe centred on
 * the selected pair) and then comes alive in the browser.
 *
 *   - sways slowly from side to side around the selected pair, so the pair
 *     stays in view; still under prefers-reduced-motion, while you drag, and
 *     when it is off screen
 *   - drag (mouse or touch) to turn it
 *   - a dot per currency; point at one for its flag, code and name
 *   - click one currency, then another, to pick a pair
 *   - the selected pair (shared with the dashboard) gets an arc, labels at both
 *     ends, and its stored rate and 30-day move
 *
 * Keyboard users choose currencies with the picker beside it, which drives
 * the same selection.
 */

const SIZE = 520;
const R = SIZE / 2 - 8;
const LAND = feature(land110, land110.objects.land);
const GRATICULE = geoGraticule10();
const SWAY_DEG = 22; // how far the idle sway turns either side
const SWAY_PERIOD_S = 16;
const IDLE_MS = 5000;

const pct = (n) => `${(n / SIZE) * 100}%`;

function useReducedMotion() {
	const [reduced, setReduced] = useState(false);
	useEffect(() => {
		const q = window.matchMedia?.("(prefers-reduced-motion: reduce)");
		if (!q) return undefined;
		setReduced(q.matches);
		const on = (e) => setReduced(e.matches);
		q.addEventListener?.("change", on);
		return () => q.removeEventListener?.("change", on);
	}, []);
	return reduced;
}

export default function Globe({ snapshot, selection, dispatch, names }) {
	const a = CURRENCY_LOCATIONS[selection.base];
	const b = CURRENCY_LOCATIONS[selection.quote];
	const [rotation, setRotation] = useState(() => (a && b ? rotationForPair(a, b) : [-10, -15]));
	const [hover, setHover] = useState(null);
	const reduced = useReducedMotion();

	const rotRef = useRef(rotation);
	rotRef.current = rotation;
	const baseRef = useRef(rotation); // the rotation the idle sway centres on
	const busyUntil = useRef(0); // auto-rotation waits until this time
	const drag = useRef(null);
	const visible = useRef(true);
	const wrapRef = useRef(null);

	const projection = useMemo(
		() => geoOrthographic().scale(R).translate([SIZE / 2, SIZE / 2]).rotate(rotation).clipAngle(90),
		[rotation],
	);
	const path = useMemo(() => geoPath(projection), [projection]);

	// Turn to show a newly selected pair.
	const pairKey = `${selection.base}-${selection.quote}`;
	const firstRender = useRef(true);
	useEffect(() => {
		if (firstRender.current) {
			firstRender.current = false;
			return undefined;
		}
		if (!a || !b) return undefined;
		const from = rotRef.current;
		const to = rotationForPair(a, b);
		baseRef.current = to;
		busyUntil.current = performance.now() + IDLE_MS;
		if (reduced) {
			setRotation(to);
			return undefined;
		}
		let frame;
		const start = performance.now();
		const step = (now) => {
			const t = Math.min(1, (now - start) / 900);
			setRotation(lerpRotation(from, to, easeOutCubic(t)));
			if (t < 1) frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [pairKey, reduced]);

	// The idle sway, only while idle and on screen. It starts from the current
	// rotation each time (sin 0 = 0), so it never jumps.
	useEffect(() => {
		if (reduced) return undefined;
		const el = wrapRef.current;
		let io;
		if (el && typeof IntersectionObserver !== "undefined") {
			io = new IntersectionObserver((entries) => {
				visible.current = entries.some((e) => e.isIntersecting);
			});
			io.observe(el);
		}
		let frame;
		let phase = 0;
		let last = performance.now();
		const tick = (now) => {
			const dt = Math.min(64, now - last);
			last = now;
			if (visible.current && !drag.current && now > busyUntil.current) {
				phase += dt / 1000;
				const [l, p] = baseRef.current;
				setRotation([l + SWAY_DEG * Math.sin((2 * Math.PI * phase) / SWAY_PERIOD_S), p]);
			} else {
				phase = 0;
			}
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(frame);
			io?.disconnect();
		};
	}, [reduced]);

	function onPointerDown(e) {
		if (e.button !== undefined && e.button !== 0) return;
		// Read the dot now: once the pointer is captured, later events target the SVG.
		drag.current = { x: e.clientX, y: e.clientY, rot: rotRef.current, moved: false, code: e.target?.dataset?.code };
		e.currentTarget.setPointerCapture?.(e.pointerId);
	}
	function onPointerMove(e) {
		const d = drag.current;
		if (!d) return;
		const scale = SIZE / e.currentTarget.getBoundingClientRect().width;
		const dx = (e.clientX - d.x) * scale;
		const dy = (e.clientY - d.y) * scale;
		if (!d.moved && Math.hypot(dx, dy) < 4) return;
		d.moved = true;
		setHover(null);
		setRotation(dragRotation(d.rot, dx, dy, R));
	}
	function onPointerUp(e) {
		const d = drag.current;
		drag.current = null;
		baseRef.current = rotRef.current;
		busyUntil.current = performance.now() + IDLE_MS;
		e.currentTarget.releasePointerCapture?.(e.pointerId);
		if (d && !d.moved) {
			if (d.code) dispatch({ type: "pick", code: d.code });
		}
	}

	const stored = findPair(snapshot, selection.base, selection.quote);
	const storedCodes = new Set(snapshot.pairs.flatMap((p) => [p.base, p.quote]));
	const dots = Object.entries(CURRENCY_LOCATIONS).filter(([, ll]) => isFacing(ll, rotation));
	const at = (ll) => projection(ll);
	const aOn = a && isFacing(a, rotation);
	const bOn = b && isFacing(b, rotation);
	const hovered = hover && CURRENCY_LOCATIONS[hover] && isFacing(CURRENCY_LOCATIONS[hover], rotation) ? hover : null;

	const endLabel = (code, ll, side) => {
		const [x, y] = at(ll);
		return (
			<span
				className={`pointer-events-none absolute flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white/95 px-2 py-1 text-[12.5px] font-semibold text-slate-900 shadow-card ${
					side === "left" ? "-translate-x-[calc(100%+12px)]" : "translate-x-3"
				}`}
				style={{ left: pct(x), top: pct(y) }}
			>
				<CurrencyFlag code={code} className="h-3 w-4 rounded-[2px]" />
				{code}
				<span className="hidden font-normal text-slate-600 sm:inline">{names[code]}</span>
			</span>
		);
	};

	// Labels point towards the middle of the globe, so they never spill out of it.
	const sideOf = (ll) => (at(ll)[0] > SIZE / 2 ? "left" : "right");

	return (
		<div ref={wrapRef} className="mx-auto w-full max-w-[560px] select-none">
			<div className="relative">
			<svg
				viewBox={`0 0 ${SIZE} ${SIZE}`}
				className="block h-auto w-full cursor-grab touch-none active:cursor-grabbing"
				role="img"
				aria-label={`A globe with a dot for each currency.${
					a && b ? ` An arc joins ${names[selection.base] ?? selection.base} and ${names[selection.quote] ?? selection.quote}.` : ""
				} Drag to turn it. Use the picker beside it to choose currencies with a keyboard.`}
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				onPointerCancel={() => (drag.current = null)}
				onPointerLeave={() => setHover(null)}
			>
				<defs>
					<radialGradient id="globe-ocean" cx="38%" cy="32%" r="75%">
						<stop offset="0%" stopColor="#ffffff" />
						<stop offset="55%" stopColor="#e9eefc" />
						<stop offset="100%" stopColor="#c8d5f8" />
					</radialGradient>
				</defs>
				<path d={path({ type: "Sphere" })} fill="url(#globe-ocean)" stroke="#c8d5f8" strokeWidth="1.5" />
				<path d={path(GRATICULE)} fill="none" stroke="#2b4ed8" strokeOpacity="0.08" strokeWidth="0.8" />
				<path d={path(LAND)} fill="#b9c8f3" stroke="#ffffff" strokeWidth="0.6" />

				{a && b && (
					<path
						key={pairKey}
						d={path({ type: "LineString", coordinates: [a, b] })}
						pathLength="1"
						className="lp-arc"
						style={{ "--lp-arc-length": 1 }}
						fill="none"
						stroke="#1c39a8"
						strokeWidth="2.5"
						strokeLinecap="round"
					/>
				)}

				{dots.map(([code, ll]) => {
					const [x, y] = at(ll);
					const chosen = code === selection.base || code === selection.quote;
					const pending = code === selection.pending;
					return (
						<circle
							key={code}
							data-code={code}
							cx={x}
							cy={y}
							r={chosen || pending ? 6 : storedCodes.has(code) ? 4 : 3}
							fill={chosen ? "#1c39a8" : pending ? "#8f5605" : storedCodes.has(code) ? "#2b4ed8" : "#64748b"}
							stroke="#ffffff"
							strokeWidth={chosen || pending ? 2.5 : 1.2}
							className="cursor-pointer"
							onPointerEnter={() => !drag.current && setHover(code)}
						/>
					);
				})}
			</svg>

			{/* Labels sit in HTML over the SVG so they can use the app's flags. */}
			<div className="pointer-events-none absolute inset-0">
				{aOn && endLabel(selection.base, a, sideOf(a))}
				{bOn && endLabel(selection.quote, b, sideOf(b))}
				{/* The pair's stored rate sits at the foot of the globe, clear of the labels. */}
				{a && b && (
					<span
						className="pointer-events-auto absolute bottom-[4%] left-1/2 max-w-[92%] -translate-x-1/2 truncate rounded-xl bg-slate-900 px-3 py-1.5 text-[12.5px] font-semibold text-white shadow-raised"
					>
						{stored ? (
							<span className="tabular-nums">
								1 {selection.base} = {fmtRate(stored.analytics.currentRate)} {selection.quote}
								{Number.isFinite(stored.analytics.change?.[30]) && (
									<span className="ml-1.5 text-slate-300">{fmtChange(stored.analytics.change[30])} in 30 days</span>
								)}
							</span>
						) : (
							<a href={`/app/#/pair/${selection.base}-${selection.quote}`} className="focus-ring rounded underline underline-offset-4">
								See it in Ratevo
							</a>
						)}
					</span>
				)}
				{hovered && (
					<span
						className="absolute flex -translate-x-1/2 translate-y-3 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12.5px] text-slate-700 shadow-raised"
						style={{ left: pct(at(CURRENCY_LOCATIONS[hovered])[0]), top: pct(at(CURRENCY_LOCATIONS[hovered])[1]) }}
						role="tooltip"
					>
						<CurrencyFlag code={hovered} className="h-3 w-4 rounded-[2px]" />
						<b className="font-semibold text-slate-900">{hovered}</b>
						{names[hovered]}
					</span>
				)}
			</div>

			</div>

			<p className="mt-3 text-center text-[13px] text-slate-600" aria-live="polite">
				{selection.pending
					? `Now pick a second currency to pair with ${selection.pending}.`
					: "Drag to turn. Click one currency, then another, to compare them."}
			</p>
		</div>
	);
}
