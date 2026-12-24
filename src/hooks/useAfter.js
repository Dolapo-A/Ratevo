import { useEffect, useState } from "react";

/** True once `active` has been true for `ms` without a break. */
export function useAfter(active, ms) {
	const [passed, setPassed] = useState(false);
	useEffect(() => {
		setPassed(false);
		if (!active) return undefined;
		const id = setTimeout(() => setPassed(true), ms);
		return () => clearTimeout(id);
	}, [active, ms]);
	return active && passed;
}

/** `value`, once it has stopped changing for `ms`. */
export function useSettled(value, ms) {
	const [settled, setSettled] = useState(value);
	useEffect(() => {
		const id = setTimeout(() => setSettled(value), ms);
		return () => clearTimeout(id);
	}, [value, ms]);
	return settled;
}
