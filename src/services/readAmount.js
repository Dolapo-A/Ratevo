import { MAX_AMOUNT } from "./amountFormat";

/**
 * Reads the amount someone typed or pasted, whichever way their country writes it.
 *
 * "1,50" is one and a half to most of Europe and West Africa's francophone
 * countries, and "1,500" is fifteen hundred to an English reader. The old field
 * deleted every comma, so "1,50" converted 150 with no warning. These rules decide
 * what a comma and a dot mean from where they are, and give no answer at all when
 * that isn't clear: a missing result is better than a confident wrong one.
 *
 * In order, once spaces are out:
 *   1. a comma and a dot     the last one is the decimal mark, the other groups
 *   2. one mark, repeated    it groups thousands (1.234.567)
 *   3. one comma + 3 digits  it groups thousands (1,500)
 *   4. any other one comma   it is the decimal mark (1,5)
 *   5. one dot               it is the decimal mark (1.500 is one and a half)
 *   6. anything else         no reading, and a message
 *
 * A comma can only group when 1 to 3 digits come before it, not starting with a
 * zero. So "0,500" is a half, not five hundred.
 *
 * `text` is the amount in one plain form ("1234.56"), which is what the page prints
 * back, so the figure shown and the figure converted are always the same.
 */

export const AMOUNT_MESSAGES = {
	symbols: "Use numbers only, like 1,500 or 1500.50",
	negative: "Enter an amount above zero",
	unreadable: "We couldn’t read that amount. Try 1500.50",
	tooLarge: "That’s more than we can convert. Try a smaller amount",
};

const problem = (key) => ({ value: null, text: "", problem: key });

/** "1.234.567": 1 to 3 digits, then groups of exactly three. */
function isGrouped(text, mark) {
	const [first, ...groups] = text.split(mark);
	return /^[1-9]\d{0,2}$/.test(first) && groups.every((g) => /^\d{3}$/.test(g));
}

/** India writes 12,34,567, so with a decimal mark to settle it, middle groups may have two digits. */
function isGroupedBeforeDecimals(text, mark) {
	const [first, ...groups] = text.split(mark);
	return /^[1-9]\d{0,2}$/.test(first) && groups.every((g, i) => (i === groups.length - 1 ? /^\d{3}$/ : /^\d{2,3}$/).test(g));
}

/** One plain form: no leading zeros, a digit before the dot, no dot left hanging. */
function plain(whole, decimals = "") {
	const digits = whole.replace(/^0+(?=\d)/, "") || "0";
	return decimals ? `${digits}.${decimals}` : digits;
}

/** The plain form of `text` (digits, commas and dots only), or null if it can't be read. */
function toPlain(text) {
	const commas = text.split(",").length - 1;
	const dots = text.split(".").length - 1;
	if (!/\d/.test(text)) return null;

	if (commas && dots) {
		const decimalAt = Math.max(text.lastIndexOf(","), text.lastIndexOf("."));
		const mark = text[decimalAt] === "," ? "." : ",";
		const whole = text.slice(0, decimalAt);
		if (!isGroupedBeforeDecimals(whole, mark)) return null;
		return plain(whole.split(mark).join(""), text.slice(decimalAt + 1));
	}
	const mark = commas ? "," : ".";
	const count = commas || dots;
	if (count === 0) return plain(text);
	const grouped = isGrouped(text, mark);
	if (count > 1) return grouped ? plain(text.split(mark).join("")) : null;
	if (commas && grouped) return plain(text.replace(",", ""));
	const [whole, decimals] = text.split(mark);
	return plain(whole, decimals);
}

/**
 * @param {string|null|undefined} typed exactly what is in the field
 * @returns {{ value: number|null, text: string, problem: null|"symbols"|"negative"|"unreadable"|"tooLarge" }}
 *   An empty field has no value and no problem.
 */
export function readAmount(typed) {
	// \s covers the no-break and narrow spaces some countries group with.
	const text = String(typed ?? "").replace(/\s/g, "");
	if (text === "") return { value: null, text: "", problem: null };
	if (/^[-−–][\d.,]*$/.test(text)) return problem("negative");
	if (/[^\d.,]/.test(text)) return problem("symbols");

	const read = toPlain(text);
	if (read === null) return problem("unreadable");
	const value = Number(read);
	return value > MAX_AMOUNT ? problem("tooLarge") : { value, text: read, problem: null };
}
