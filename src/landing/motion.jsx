import { useEffect, useRef, useState } from "react";

/**
 * Small motion helpers for the landing page. Content is always rendered in its
 * final state first (that is what the prerendered HTML shows); motion is only
 * added after hydration, only for things not yet on screen, and never under
 * prefers-reduced-motion.
 */

function prefersReducedMotion() {
	return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Calls `onEnter` once, the first time the element scrolls into view. */
function useFirstView(ref, onEnter) {
	useEffect(() => {
		const el = ref.current;
		if (!el || typeof IntersectionObserver === "undefined") return undefined;
		const io = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					io.disconnect();
					onEnter();
				}
			},
			{ threshold: 0.2 },
		);
		io.observe(el);
		return () => io.disconnect();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
}

function belowTheFold(el) {
	return el.getBoundingClientRect().top > window.innerHeight * 0.9;
}

/** A block that rises in as it scrolls into view. */
export function Reveal({ children, className = "", as: Tag = "div", delay = 0 }) {
	const ref = useRef(null);
	const [phase, setPhase] = useState("shown");
	useEffect(() => {
		if (!prefersReducedMotion() && ref.current && belowTheFold(ref.current)) setPhase("waiting");
	}, []);
	useFirstView(ref, () => setPhase("shown"));
	return (
		<Tag
			ref={ref}
			className={`lp-reveal ${phase === "waiting" ? "lp-reveal-waiting" : ""} ${className}`}
			style={delay ? { transitionDelay: `${delay}ms` } : undefined}
		>
			{children}
		</Tag>
	);
}
