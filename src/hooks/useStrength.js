import { useQuery } from "@tanstack/react-query";
import { fetchStrength } from "../services/analyticsService";

/** The currency rankings for one base currency and period. */
export function useStrength(base, period, enabled = true) {
	const { data = null, error, isLoading, isFetching } = useQuery({
		queryKey: ["strength", base, period],
		queryFn: () => fetchStrength(base, period),
		enabled: enabled && !!base,
		// Built from a once-a-day snapshot, so there is nothing new to fetch often.
		staleTime: 1000 * 60 * 30,
		// Retry a network blip once, but not "not enough history": that will not
		// change until tomorrow's snapshot.
		retry: (count, err) => err?.code !== "HISTORY_UNAVAILABLE" && count < 1,
	});

	return {
		strength: data,
		error,
		isLoading,
		isFetching,
		isHistoryUnavailable: error?.code === "HISTORY_UNAVAILABLE",
	};
}
