import { useQuery } from "@tanstack/react-query";
import { fetchCurrencies } from "../services/currencyService";
import { QUERY_SETTINGS } from "../services/request";
import { LOCAL_CURRENCIES } from "../config/supportedCurrencies";

/**
 * The currencies the pickers offer. The app ships with the same list, so the
 * pickers work before this request answers and when it fails.
 */
export function useFetchCurrencies() {
	const { data } = useQuery({
		queryKey: ["currencies"],
		queryFn: fetchCurrencies,
		staleTime: 120000,
		refetchInterval: 360000,
		...QUERY_SETTINGS,
	});

	return { currencies: data ?? LOCAL_CURRENCIES };
}
