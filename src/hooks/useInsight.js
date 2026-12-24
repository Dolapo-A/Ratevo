import { useQuery } from "@tanstack/react-query";
import { fetchInsight } from "../services/analyticsService";
import { QUERY_SETTINGS } from "../services/request";

/**
 * The AI pair summary for the pair currently on screen.
 *
 * Three settings differ from useAnalytics, and each one is about cost. A new
 * summary is a paid model call, and the server limits how many it makes a day.
 *
 *   staleTime 1 hour   The server caches a summary until the next daily snapshot
 *                      and tells the CDN to keep it for an hour. Asking more often
 *                      would only re-read the same text.
 *   no refetchInterval The summary describes one day's data. Polling cannot
 *                      change it.
 *   no retry           A failed request may have been a model call that failed.
 *                      Retrying could pay for a second one, and the measured
 *                      cards already give the full picture without it.
 *
 * Skipped for a currency against itself, where the server has nothing to say.
 */
export function useInsight(baseCurrency, quoteCurrency, period = 30, enabled = true) {
	const { data = null, error, isLoading } = useQuery({
		queryKey: ["insight", baseCurrency, quoteCurrency, period],
		queryFn: () => fetchInsight(baseCurrency, quoteCurrency, period),
		enabled: enabled && !!baseCurrency && !!quoteCurrency && baseCurrency !== quoteCurrency,
		staleTime: 1000 * 60 * 60,
		refetchOnWindowFocus: false,
		...QUERY_SETTINGS,
		refetchOnReconnect: false,
	});

	return {
		/** The whole response: `insight`, `insightUnavailable`, `measured`, `provenance`. */
		response: data,
		error,
		isLoading,
	};
}
