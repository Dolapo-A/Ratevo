import { useQuery } from "@tanstack/react-query";
import { userLocationApi } from "../services/locationService";
import { QUERY_SETTINGS } from "../services/request";

export function useUserLocation() {
	const {
		data: locationData,
		error: locationError,
		isLoading: isLoadingLocation,
	} = useQuery({
		queryKey: ["userLocation"],
		queryFn: userLocationApi,
		...QUERY_SETTINGS,
		staleTime: 24 * 60 * 60 * 1000, // Consider location data fresh for 24 hours
	});

	return { locationData, locationError, isLoadingLocation };
}
