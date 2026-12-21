import { useEffect, useMemo, useRef, useState } from "react";
import { geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";
import CurrencyFlag from "../../components/CurrencyFlag";
import { CURRENCY_LOCATIONS } from "../../landing/data/currencyLocations";
import { isFacing, lerpRotation, rotationForPair } from "../../landing/globe/geo";
import { useQuote } from "../../hooks/useQuote";
import { fmtRate } from "../../services/rateFormat";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";

/**
 * The globe beside the sign-in and create-account forms.
 *
 * Decoration, not a control: it is hidden from screen readers, takes no
 * pointer or keyboard input, and so can never pull focus from the form.
 * It turns from one pair of countries to the next, draws the arc between
 * them, and shows today's rate for that pair from the API (hidden until it
 * has loaded, so there is never a stale or made-up figure).
 *
 * A lighter cousin of the landing page's interactive globe: same map, same
 * colours, same d3 projection, none of the dragging or picking.
 *
 * Motion: still on one pair under prefers-reduced-motion; paused while the
 * tab is in the background.
 */

const SIZE = 520;
const R = SIZE / 2 - 8;
const LAND = feature(land110, land110.objects.land);
const GRATICULE = geoGraticule10();

/** Pairs on different continents, so each turn travels somewhere new. */
export const TOUR = [
	["USD", "NGN"],
	["GBP", "INR"],
	["EUR", "JPY"],
	["CAD", "MXN"],
	["AUD", "ZAR"],
	["USD", "BRL"],
	["GBP", "KES"],
	["EUR", "AED"],
	["SGD", "GHS"],
	["CHF", "USD"],
].filter(([a, b]) => CURRENCY_LOCATIONS[a] && CURRENCY_LOCATIONS[b]);

const HOLD_MS = 4200; // time on each pair
const TURN_MS = 1600; // time to turn to the next
const DRIFT_DEG_S = 2.5; // the slow turn while holding

const pct = (n) => `${(n / SIZE) * 100}%`;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

let names;
function currencyName(code) {
	try {
		names ??= new Intl.DisplayNames(["en"], { type: "currency" });
		return names.of(code);
	} catch {
		return code;
	}
}

export default function AuthGlobe() {
	const reduced = usePrefersReducedMotion();
	const [index, setIndex] = useState(0);
	const [base, quote] = TOUR[index];
	const [rotation, setRotation] = useState(() => rotationForPair(CURRENCY_LOCATIONS[base], CURRENCY_LOCATIONS[quote]));
	const rotRef = useRef(rotation);
	rotRef.current = rotation;

	// Turn to the current pair, then drift slowly until the next one.
	useEffect(() => {
		const target = rotationForPair(CURRENCY_LOCATIONS[base], CURRENCY_LOCATIONS[quote]);
		if (reduced) {
			setRotation(target);
			return undefined;
		}
		const from = rotRef.current;
		let frame;
		let last = performance.now();
		let elapsed = 0;
		const tick = (now) => {
			// Background tabs: time stands still, so nothing jumps on return.
			elapsed += document.hidden ? 0 : Math.min(64, now - last);
			last = now;
			if (elapsed < TURN_MS) {
				setRotation(lerpRotation(from, target, easeInOut(elapsed / TURN_MS)));
			} else {
				const drift = ((elapsed - TURN_MS) / 1000) * DRIFT_DEG_S;
				setRotation([target[0] + drift, target[1], target[2] ?? 0]);
			}
			if (elapsed >= TURN_MS + HOLD_MS) {
				setIndex((i) => (i + 1) % TOUR.length);
				return;
			}
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [index, reduced]);

	const projection = useMemo(
		() => geoOrthographic().scale(R).translate([SIZE / 2, SIZE / 2]).rotate(rotation).clipAngle(90),
		[rotation]
	);
	const path = useMemo(() => geoPath(projection), [projection]);
	const a = CURRENCY_LOCATIONS[base];
	const b = CURRENCY_LOCATIONS[quote];
	const at = (ll) => projection(ll);

	const { quote: live } = useQuote(base, quote);
	const rate = Number.isFinite(live?.rate) ? live.rate : null;

	const label = (code, ll) => {
		if (!isFacing(ll, rotation)) return null;
		const [x, y] = at(ll);
		const left = x > SIZE / 2;
		return (
			<span
				key={code}
				className={`auth-globe-label absolute flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white/95 px-2.5 py-1 text-[13px] font-semibold text-slate-900 shadow-card ${
					left ? "-translate-x-[calc(100%+12px)]" : "translate-x-3"
				}`}
				style={{ left: pct(x), top: pct(y) }}
			>
				<CurrencyFlag code={code} className="h-3 w-4 rounded-[2px]" />
				{code}
				<span className="font-normal text-slate-600">{currencyName(code)}</span>
			</span>
		);
	};

	return (
		<div aria-hidden="true" className="pointer-events-none mx-auto w-full max-w-[520px] select-none">
			<div className="relative">
				<svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="block h-auto w-full">
					<defs>
						<radialGradient id="auth-globe-ocean" cx="38%" cy="32%" r="75%">
							<stop offset="0%" stopColor="#ffffff" />
							<stop offset="55%" stopColor="#e9eefc" />
							<stop offset="100%" stopColor="#c8d5f8" />
						</radialGradient>
					</defs>
					<path d={path({ type: "Sphere" })} fill="url(#auth-globe-ocean)" stroke="#c8d5f8" strokeWidth="1.5" />
					<path d={path(GRATICULE)} fill="none" stroke="#2b4ed8" strokeOpacity="0.08" strokeWidth="0.8" />
					<path d={path(LAND)} fill="#b9c8f3" stroke="#ffffff" strokeWidth="0.6" />
					{Object.entries(CURRENCY_LOCATIONS)
						.filter(([code, ll]) => code !== base && code !== quote && isFacing(ll, rotation))
						.map(([code, ll]) => {
							const [x, y] = at(ll);
							return <circle key={code} cx={x} cy={y} r="2.6" fill="#64748b" fillOpacity="0.55" />;
						})}
					<path
						key={`${base}-${quote}`}
						d={path({ type: "LineString", coordinates: [a, b] }) || undefined}
						pathLength="1"
						className="auth-globe-arc"
						fill="none"
						stroke="#1c39a8"
						strokeWidth="2.5"
						strokeLinecap="round"
					/>
					{[a, b].map((ll, i) =>
						isFacing(ll, rotation) ? (
							<circle key={i} cx={at(ll)[0]} cy={at(ll)[1]} r="6" fill="#1c39a8" stroke="#ffffff" strokeWidth="2.5" />
						) : null
					)}
				</svg>
				<div className="absolute inset-0">
					{label(base, a)}
					{label(quote, b)}
				</div>
			</div>
			<p className="mt-4 flex min-h-[34px] justify-center">
				{rate !== null ? (
					<span key={`${base}-${quote}`} className="auth-globe-label rounded-xl bg-slate-900 px-3.5 py-1.5 text-[13.5px] font-semibold tabular-nums text-white shadow-raised">
						1 {base} = {fmtRate(rate)} {quote}
						<span className="ml-1.5 font-normal text-slate-300">today</span>
					</span>
				) : null}
			</p>
		</div>
	);
}
