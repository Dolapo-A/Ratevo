import { useEffect, useRef, useState } from "react";
import { isOldWording } from "../services/insightText";
import { PAIRS } from "./pairs";
import { pairKey } from "./snapshot";
import { snapshotProblems } from "./snapshotShape";

/**
 * Keeps the landing page on the same daily snapshot as the app.
 *
 * The page is a static file, so the figures in it are from the day it was built.
 * When it opens it asks the API for the newest snapshot and, if that is newer and
 * complete, replaces the whole set at once: preview, pair list, score and rankings
 * never show two different days. If the request fails, is slow or comes back
 * incomplete, the stored set stays and nothing on the page goes blank.
 */

const API = import.meta.env.VITE_RATEVO_API_URL || "https://currency-exchange-api-eight.vercel.app";
const TIMEOUT_MS = 10_000;
/** A page left open overnight checks again when it is next looked at. */
const RECHECK_MS = 60 * 60 * 1000;

async function getJson(path) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
	try {
		const res = await fetch(`${API}${path}`, { signal: controller.signal });
		if (!res.ok) throw new Error(`${path} answered ${res.status}`);
		return await res.json();
	} finally {
		clearTimeout(timer);
	}
}

/** The newest snapshot if it is usable and newer than `current`, else null. */
export async function fetchNewerSnapshot(current) {
	try {
		const next = await getJson(`/api/homepage?pairs=${PAIRS.join(",")}`);
		if (snapshotProblems(next).length > 0 || next.asOf <= current.asOf) return null;
		return next;
	} catch {
		return null;
	}
}

/**
 * @param {object} stored the snapshot built into the page
 * @param {boolean} live  false in tests and anywhere the stored set must stay
 */
export function useLatestSnapshot(stored, live = true) {
	const [snapshot, setSnapshot] = useState(stored);
	const current = useRef(stored);

	useEffect(() => {
		if (!live) return undefined;
		let active = true;
		let checkedAt = 0;
		const check = async () => {
			if (document.visibilityState === "hidden" || Date.now() - checkedAt < RECHECK_MS) return;
			checkedAt = Date.now();
			const next = await fetchNewerSnapshot(current.current);
			if (!active || !next) return;
			current.current = next;
			setSnapshot(next);
		};
		check();
		document.addEventListener("visibilitychange", check);
		return () => {
			active = false;
			document.removeEventListener("visibilitychange", check);
		};
	}, [live]);

	return snapshot;
}

/**
 * The AI summary for the pair on screen. A stored snapshot carries its own. A
 * refreshed one doesn't, so it is asked for separately, and only used when it was
 * written from the same day's rates. One written before the page and the AI shared
 * their words ("Upward", "Neutral") counts as not having one.
 */
export function usePairInsight(snapshot, pair) {
	const [found, setFound] = useState({});
	const id = `${snapshot.asOf}|${pairKey(pair)}`;
	const stored = isOldWording(pair.insight) ? undefined : pair.insight;
	const wanted = stored === undefined && !(id in found);

	useEffect(() => {
		if (!wanted) return undefined;
		let active = true;
		getJson(`/api/insights?base=${pair.base}&quote=${pair.quote}&period=${snapshot.period}`)
			.then((r) => (r?.provenance?.dataAsOf === snapshot.asOf && !isOldWording(r) ? r : null))
			.catch(() => null)
			.then((r) => active && setFound((f) => ({ ...f, [id]: r })));
		return () => {
			active = false;
		};
	}, [wanted, id, pair.base, pair.quote, snapshot.asOf, snapshot.period]);

	return { insight: stored ?? found[id] ?? null, isLoading: wanted };
}
