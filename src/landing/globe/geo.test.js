import { describe, expect, it } from "vitest";
import { clampTilt, dragRotation, isFacing, lerpRotation, midpoint, rotationForPair, rotationToCenter, wrap180 } from "./geo";
import { CURRENCY_LOCATIONS, UNPLACED } from "../data/currencyLocations";

const close = (a, b, d = 0.5) => expect(Math.abs(a - b)).toBeLessThan(d);

describe("globe geometry", () => {
	it("centres a point by rotating by its negative", () => {
		expect(rotationToCenter([8, 10])).toEqual([-8, -10]);
		expect(clampTilt(-85)).toBe(-70);
	});

	it("knows which side of the globe a point is on", () => {
		const r = rotationToCenter([0, 0]);
		expect(isFacing([20, 10], r)).toBe(true);
		expect(isFacing([180, 0], r)).toBe(false);
	});

	it("puts both ends of a pair in view", () => {
		const usd = CURRENCY_LOCATIONS.USD;
		const ngn = CURRENCY_LOCATIONS.NGN;
		const r = rotationForPair(usd, ngn);
		expect(isFacing(usd, r)).toBe(true);
		expect(isFacing(ngn, r)).toBe(true);
	});

	it("finds the great-circle midpoint", () => {
		const [lon, lat] = midpoint([0, 0], [90, 0]);
		close(lon, 45);
		close(lat, 0);
	});

	it("turns the short way round", () => {
		expect(wrap180(190)).toBe(-170);
		const [l] = lerpRotation([170, 0], [-170, 0], 0.5);
		close(Math.abs(wrap180(l)), 180, 0.001);
	});

	it("drags with a capped tilt", () => {
		expect(dragRotation([0, 0], 100, 0, 250)[0]).toBeGreaterThan(0);
		expect(dragRotation([0, 60], 0, -1000, 250)[1]).toBe(70);
	});

	it("places almost every currency, and says which it could not", () => {
		expect(Object.keys(CURRENCY_LOCATIONS).length).toBeGreaterThanOrEqual(155);
		expect(CURRENCY_LOCATIONS.EUR).toEqual([8.6821, 50.1109]);
		Object.values(CURRENCY_LOCATIONS).forEach(([lon, lat]) => {
			expect(Math.abs(lon)).toBeLessThanOrEqual(180);
			expect(Math.abs(lat)).toBeLessThanOrEqual(90);
		});
		expect(UNPLACED.map((u) => u.slice(0, 3))).toEqual(["GIP", "TVD", "XDR"]);
	});
});
