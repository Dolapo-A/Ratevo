/** 0.25% · 12.4% · 1,232%: fewer decimals as the number grows, so a huge move still fits its tile. Sign is left to the caller. */
export function compactPct(value) {
	const abs = Math.abs(value);
	const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
	return `${abs.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}
