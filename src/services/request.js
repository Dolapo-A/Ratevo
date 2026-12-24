/**
 * services/request.js
 *
 * One way to ask the API for JSON, with a deadline. Every request either answers
 * or fails within `timeoutMs`, including its one retry, so no part of the page can
 * load for ever.
 *
 * A 4xx answer is never retried: the request itself was wrong and asking again
 * gets the same answer. (Retrying them for ever is what filled the console with
 * 400s and kept unknown pairs loading.)
 */
export const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_AFTER_MS = 700;

export class RequestError extends Error {
	/** @param {"timeout"|"network"|"http"} kind */
	constructor(message, { kind, status = null, body = null }) {
		super(message);
		this.name = "RequestError";
		this.kind = kind;
		this.status = status;
		this.body = body;
	}
}

const wait = (ms, signal) =>
	new Promise((resolve) => {
		const id = setTimeout(resolve, ms);
		signal.addEventListener("abort", () => (clearTimeout(id), resolve()), { once: true });
	});

async function once(url, message, signal) {
	let response;
	try {
		response = await fetch(url, { signal });
		if (response.ok) return await response.json();
	} catch {
		throw new RequestError(message, { kind: "network" });
	}
	const body = await response.json().catch(() => null);
	throw new RequestError(message, { kind: "http", status: response.status, body });
}

/**
 * @param {string} url
 * @param {object} [options]
 * @param {string} [options.message] the error's message
 * @param {number} [options.timeoutMs] for the whole request, retry included
 * @param {boolean} [options.retry] false for requests that cost money to repeat
 */
export async function requestJson(url, { message = "Request failed", timeoutMs = REQUEST_TIMEOUT_MS, retry = true } = {}) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		try {
			return await once(url, message, controller.signal);
		} catch (error) {
			// 503 is the API saying it has no history for this pair, which a retry can't change.
			const worthRetrying = error.kind === "network" || (error.status >= 500 && error.status !== 503);
			if (!retry || !worthRetrying || controller.signal.aborted) throw error;
			await wait(RETRY_AFTER_MS, controller.signal);
			return await once(url, message, controller.signal);
		}
	} catch (error) {
		if (controller.signal.aborted) throw new RequestError(message, { kind: "timeout" });
		throw error;
	} finally {
		clearTimeout(timer);
	}
}

/**
 * React Query settings shared by everything that uses requestJson. Its own retries
 * are off, because the deadline above covers them, and "always" makes a request
 * fail when the device is offline instead of waiting silently for a connection.
 */
export const QUERY_SETTINGS = { retry: false, networkMode: "always", refetchOnReconnect: true };
