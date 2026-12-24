import { requestJson } from "./request";

/** Only picks the pair a first visit opens on, so it isn't waited for long. */
export async function userLocationApi() {
	return requestJson("https://ipapi.co/json/", {
		message: "Failed to detect location",
		timeoutMs: 4000,
		retry: false,
	});
}
