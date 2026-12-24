import { useEffect, useMemo } from "react";
import { useQuote } from "./useQuote";
import { useAnalytics } from "./useAnalytics";
import { useConversionHistory } from "./useConversionHistory";
import { loadSavedRates, saveRates } from "../services/savedRates";

/** The page's states. "short" (too few days for a period) is worked out per section. */
export const PAGE = { loading: "loading", ready: "ready", unknown: "unknown", failed: "failed", older: "older" };

const day = (value) => (value ? String(value).slice(0, 10) : null);

/**
 * Everything the Today page knows about one pair, and which state it is in.
 *
 * The rate, the analysis and the past rates are three separate requests, so one
 * failing leaves the others alone. The page as a whole only fails when there is no
 * rate to show from anywhere:
 *
 *   1. /api/quote, or the same rate from /api/analytics if the quote fails;
 *   2. otherwise the last rates this device saw for the pair ("older");
 *   3. otherwise "failed".
 *
 * A saved analysis or chart is only used when it is from the same day as the rate
 * on screen, so the page never mixes days.
 *
 * With `unknown`, or without both codes, nothing is requested.
 */
export function usePairRates(base, quote, period, { unknown = false } = {}) {
	const b = unknown ? "" : base;
	const q = unknown ? "" : quote;
	const quoteQuery = useQuote(b, q);
	const analyticsQuery = useAnalytics(b, q, period);
	const historyQuery = useConversionHistory(b, q, period);

	const live = useMemo(() => {
		const fromQuote = quoteQuery.quote;
		if (Number.isFinite(fromQuote?.rate)) {
			// Dated only when both halves of the rate are from the same day.
			const date = day(fromQuote.base?.asOf);
			return { rate: fromQuote.rate, date: date && date === day(fromQuote.quote?.asOf) ? date : null };
		}
		const a = analyticsQuery.analytics;
		return Number.isFinite(a?.currentRate) ? { rate: a.currentRate, date: day(a.coverage?.last) } : null;
	}, [quoteQuery.quote, analyticsQuery.analytics]);

	const anyFailed = Boolean(quoteQuery.queryError || analyticsQuery.queryError || historyQuery.queryError);
	const saved = useMemo(() => (anyFailed && b && q ? loadSavedRates(b, q) : null), [anyFailed, b, q]);

	const pending = !b || !q || quoteQuery.isLoading || analyticsQuery.isLoading;
	const same = Boolean(b) && b === q;
	const shown = live ?? (pending ? null : saved);
	// The newest rates failed, and what is on screen came from an earlier load.
	const older = Boolean(shown) && (!live || Boolean(quoteQuery.queryError && quoteQuery.quote));

	const state = unknown
		? PAGE.unknown
		: older
			? PAGE.older
			: shown || same
				? PAGE.ready
				: pending
					? PAGE.loading
					: PAGE.failed;

	const savedForDay = saved && shown && saved.date === shown.date ? saved : null;
	const analytics = analyticsQuery.analytics ?? savedForDay?.analytics?.[period] ?? null;
	const history = historyQuery.history ?? savedForDay?.history?.[period] ?? null;

	const { analytics: liveAnalytics } = analyticsQuery;
	const { history: liveHistory } = historyQuery;
	useEffect(() => {
		if (!b || !q || !live?.date) return;
		saveRates(b, q, {
			...live,
			period,
			analytics: day(liveAnalytics?.coverage?.last) === live.date ? liveAnalytics : undefined,
			history: day(liveHistory?.data?.at(-1)?.date) === live.date ? liveHistory : undefined,
		});
	}, [b, q, period, live, liveAnalytics, liveHistory]);

	return {
		state,
		rate: shown?.rate ?? null,
		date: shown?.date ?? null,
		analytics,
		isLoadingAnalytics: !same && !analytics && (!b || !q || analyticsQuery.isLoading),
		/** Failed, as opposed to the API answering that it has no history for the pair. */
		analyticsFailed: !analytics && Boolean(analyticsQuery.queryError) && !analyticsQuery.isHistoryUnavailable,
		noHistory: !analytics && analyticsQuery.isHistoryUnavailable,
		history,
		isLoadingHistory: !same && !history && (!b || !q || historyQuery.isLoading),
		historyFailed: !history && Boolean(historyQuery.queryError),
		/** Asks again for whatever failed. */
		retry() {
			if (quoteQuery.queryError) quoteQuery.refetch();
			if (analyticsQuery.queryError) analyticsQuery.refetch();
			if (historyQuery.queryError) historyQuery.refetch();
		},
	};
}
