import { useQuery } from "@tanstack/react-query";
import { getconversionHistoryApi } from "../services/currencyService";
import { QUERY_SETTINGS } from "../services/request";

export function useConversionHistory(currencyA, currencyB, period = 1) {
	const {
		data: history = null,
		error: queryError,
		isLoading,
		refetch,
	} = useQuery({
		queryKey: ["conversionhistory", currencyA, currencyB, period],
		queryFn: () => getconversionHistoryApi(currencyA, currencyB, period),
		// A currency against itself is a flat line at 1, so there is nothing to
		// fetch. Matches useQuote and useAnalytics.
		enabled: !!currencyA && !!currencyB && currencyA !== currencyB,
		staleTime: 1000 * 60 * 10,
		refetchInterval: 1000 * 60 * 60,
		...QUERY_SETTINGS,
	});

	return {
		history,
		queryError,
		isLoading,
		refetch,
	};
}
