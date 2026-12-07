import { useQuery } from "@tanstack/react-query";
import { fetchStrength } from "../services/analyticsService";

/**
 * The currency rankings for one base currency and period.
 *
 * `volatility: true` asks for each currency's volatility as well. That reads
 * every snapshot in the window, so it is slower and only requested for the
 * views that need it (Most stable, Most volatile, or sorting by it). The
 * plain ranking keeps showing meanwhile: `strength` falls back to it until the
 * fuller response arrives, and `isLoadingVolatility` says the column is coming.
 */
export function useStrength(base, period, enabled = true, { volatility = false } = {}) {
	const retry = (count, err) => err?.code !== "HISTORY_UNAVAILABLE" && count < 1;
	// Built from a once-a-day snapshot, so there is nothing new to fetch often.
	const staleTime = 1000 * 60 * 30;

	const plain = useQuery({
		queryKey: ["strength", base, period],
		queryFn: () => fetchStrength(base, period),
		enabled: enabled && !!base,
		staleTime,
		// Retry a network blip once, but not "not enough history": that will not
		// change until tomorrow's snapshot.
		retry,
	});
	const full = useQuery({
		queryKey: ["strength", base, period, "volatility"],
		queryFn: () => fetchStrength(base, period, { volatility: true }),
		enabled: enabled && !!base && volatility,
		staleTime,
		retry,
	});

	const data = (volatility && full.data) || plain.data || null;
	const error = plain.error;

	return {
		strength: data,
		error,
		isLoading: plain.isLoading,
		isFetching: plain.isFetching || full.isFetching,
		isHistoryUnavailable: error?.code === "HISTORY_UNAVAILABLE",
		hasVolatility: Boolean(full.data),
		isLoadingVolatility: volatility && full.isLoading,
		volatilityError: volatility ? full.error : null,
	};
}
