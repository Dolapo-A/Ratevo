import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PAGE, usePairRates } from "./usePairRates";
import { loadSavedRates, saveRates } from "../services/savedRates";
import { requestJson } from "../services/request";

const quote = (rate = 1398.9, date = "2026-12-24") => ({ rate, base: { asOf: date }, quote: { asOf: date } });
const analytics = (rate = 1398.9, date = "2026-12-24") => ({ currentRate: rate, period: 30, coverage: { last: date, available: 350 } });
const history = (date = "2026-12-24") => ({ data: [{ date, value: 1398.9 }] });

const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const bad = (status, body = {}) => ({ ok: false, status, json: async () => body });
let api;
const store = {};
beforeEach(() => {
	api = { quote: () => ok(quote()), analytics: () => ok(analytics()), history: () => ok(history()) };
	Object.keys(store).forEach((k) => delete store[k]);
	vi.stubGlobal("localStorage", { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)) });
	vi.stubGlobal("fetch", vi.fn(async (url) => api[/api\/(\w+)/.exec(url)[1]](url)));
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function open(base = "USD", to = "NGN", options) {
	const client = new QueryClient();
	const wrapper = ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
	return renderHook(() => usePairRates(base, to, 30, options), { wrapper }).result;
}
const offline = () => {
	throw new TypeError("Failed to fetch");
};

describe("the state of a pair page", () => {
	test("loading, then ready, and keeps a copy without any amount", async () => {
		const r = open();
		expect(r.current.state).toBe(PAGE.loading);
		await waitFor(() => expect(r.current.history).toBeTruthy());
		expect(r.current.state).toBe(PAGE.ready);
		expect(loadSavedRates("USD", "NGN")).toMatchObject({ date: "2026-12-24", rate: 1398.9 });
	});

	test("an unknown pair asks for nothing", () => {
		const r = open("XXX", "YYY", { unknown: true });
		expect(r.current.state).toBe(PAGE.unknown);
		expect(fetch).not.toHaveBeenCalled();
	});

	test("one request failing leaves the others working", async () => {
		api.quote = () => bad(400);
		const r = open();
		await waitFor(() => expect(r.current.state).toBe(PAGE.ready));
		expect(r.current.rate).toBe(1398.9); // from the analysis, which holds the same rate
		api.quote = () => ok(quote());
	});

	test("a failed analysis is told apart from a pair with no history", async () => {
		api.analytics = () => bad(400);
		const failed = open();
		await waitFor(() => expect(failed.current.analyticsFailed).toBe(true));
		expect(failed.current).toMatchObject({ state: PAGE.ready, noHistory: false, rate: 1398.9 });

		api.analytics = () => bad(503);
		const none = open();
		await waitFor(() => expect(none.current.noHistory).toBe(true));
		expect(none.current).toMatchObject({ state: PAGE.ready, analyticsFailed: false });
	});

	test("nothing loads: failed, then Try again recovers", async () => {
		api = { quote: offline, analytics: offline, history: offline };
		const r = open();
		await waitFor(() => expect(r.current.state).toBe(PAGE.failed), { timeout: 3000 });
		api = { quote: () => ok(quote()), analytics: () => ok(analytics()), history: () => ok(history()) };
		act(() => r.current.retry());
		await waitFor(() => expect(r.current.state).toBe(PAGE.ready));
	});

	test("nothing loads but there is a saved copy: older rates, all from one day", async () => {
		saveRates("USD", "NGN", {
			date: "2026-12-23",
			rate: 1390,
			period: 30,
			analytics: analytics(1390, "2026-12-23"),
			history: history("2026-12-23"),
		});
		api = { quote: offline, analytics: offline, history: offline };
		const r = open();
		await waitFor(() => expect(r.current.state).toBe(PAGE.older), { timeout: 3000 });
		expect(r.current).toMatchObject({ rate: 1390, date: "2026-12-23" });
		expect(r.current.analytics.currentRate).toBe(1390);
	});

	test("an old saved analysis is never shown beside a newer rate", async () => {
		saveRates("USD", "NGN", { date: "2026-12-23", rate: 1390, period: 30, analytics: analytics(1390, "2026-12-23") });
		api.analytics = () => bad(400);
		const r = open();
		await waitFor(() => expect(r.current.analyticsFailed).toBe(true));
		expect(r.current.analytics).toBeNull();
	});
});

describe("saved rates", () => {
	test("a newer day replaces the copy, an older one is ignored, and six pairs are kept", () => {
		saveRates("USD", "NGN", { date: "2026-12-23", rate: 1, period: 30, analytics: { a: 1 } });
		saveRates("USD", "NGN", { date: "2026-12-24", rate: 2, period: 30 });
		saveRates("USD", "NGN", { date: "2026-12-22", rate: 3, period: 30 });
		expect(loadSavedRates("USD", "NGN")).toEqual({ date: "2026-12-24", rate: 2, analytics: {}, history: {} });
		["EUR", "GBP", "JPY", "CAD", "AUD", "INR"].forEach((c) => saveRates("USD", c, { date: "2026-12-24", rate: 1, period: 30 }));
		expect(loadSavedRates("USD", "NGN")).toBeNull();
	});
});

describe("requestJson", () => {
	const hang = (_, { signal }) =>
		new Promise((_, reject) => signal.addEventListener("abort", () => reject(new DOMException("", "AbortError"))));

	test("gives up at ten seconds", async () => {
		vi.useFakeTimers();
		fetch.mockImplementation(hang);
		const result = requestJson("https://x.test").catch((e) => e);
		await vi.advanceTimersByTimeAsync(9900);
		expect(await Promise.race([result, Promise.resolve("waiting")])).toBe("waiting");
		await vi.advanceTimersByTimeAsync(200);
		expect((await result).kind).toBe("timeout");
	});

	test("never repeats a 4xx, and tries a server error once more", async () => {
		fetch.mockImplementation(async () => bad(400));
		await requestJson("https://x.test").catch(() => {});
		expect(fetch).toHaveBeenCalledTimes(1);
		fetch.mockClear();
		fetch.mockImplementationOnce(async () => bad(500)).mockImplementation(async () => ok({ a: 1 }));
		expect(await requestJson("https://x.test")).toEqual({ a: 1 });
		expect(fetch).toHaveBeenCalledTimes(2);
	});
});
