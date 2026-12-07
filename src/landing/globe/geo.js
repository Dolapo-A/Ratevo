import { geoDistance, geoInterpolate } from "d3-geo";

/**
 * Pure helpers for the landing page's globe. Rotations are d3-geo's
 * [lambda, phi] (degrees): rotating by [-lon, -lat] brings [lon, lat] to the
 * centre of an orthographic projection.
 */

export const MAX_TILT = 70;

/** The rotation that puts a [lon, lat] point at the centre of the globe. */
export function rotationToCenter([lon, lat]) {
	return [-lon, clampTilt(-lat)];
}

export function clampTilt(phi) {
	return Math.max(-MAX_TILT, Math.min(MAX_TILT, phi));
}

/** Wraps degrees into [-180, 180). */
export function wrap180(deg) {
	return ((((deg + 180) % 360) + 360) % 360) - 180;
}

/** The point halfway along the great circle between a and b. */
export function midpoint(a, b) {
	return geoInterpolate(a, b)(0.5);
}

/** The rotation that shows both a and b: centred on their midpoint. */
export function rotationForPair(a, b) {
	return rotationToCenter(midpoint(a, b));
}

/** True when [lon, lat] faces the viewer under `rotation` (not behind the globe). */
export function isFacing(point, rotation, margin = 0.04) {
	const center = [-rotation[0], -rotation[1]];
	return geoDistance(point, center) < Math.PI / 2 - margin;
}

/** Rotation part-way from `from` to `to`, turning the short way round. */
export function lerpRotation(from, to, t) {
	const dLambda = wrap180(to[0] - from[0]);
	return [from[0] + dLambda * t, from[1] + (to[1] - from[1]) * t];
}

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/** The new rotation after dragging by (dx, dy) pixels on a globe of radius r. */
export function dragRotation(rotation, dx, dy, r) {
	const k = 75 / r; // degrees per pixel, so a drag across the globe turns it about 150 degrees
	return [rotation[0] + dx * k, clampTilt(rotation[1] - dy * k)];
}
