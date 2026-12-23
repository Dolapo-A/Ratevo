/** The windows the converter looks back over, in days. */
export const PAST_WINDOWS = [30, 90, 180, 365];

/**
 * What the same amount got 30 days, 90 days, 6 months and 1 year ago, against
 * today: "am I getting more or less than before?" in money.
 *
 * "Then" is the rate the engine recorded at the start of each window, with its
 * date, not a level worked back from today's rate and a percentage. A window is
 * included only when it ends on the day the converter's rate is from, so both
 * figures are recorded rates and exactly one window apart. A window with too
 * little history is left out.
 *
 * An amount worth less than 1 today is scaled up by thousands (100 NGN becomes
 * 100,000 NGN), because at two decimals 0.075 and 0.072 USD both say nothing.
 * `amount` in the result is the one the rows are for.
 *
 * @param {object} args
 * @param {number} args.amount
 * @param {number|null} args.rate       today's rate in the converter's direction
 * @param {string|null} args.rateDate   the day that rate is from (YYYY-MM-DD)
 * @param {object|null} args.moves      analytics.moves
 * @param {boolean} args.inverted       true when the analytics quote the pair the
 *                                      other way round from the converter
 * @returns {{ amount: number, rows: Array<{ days: number, date: string, then: number, diff: number }> }}
 */
export function pastAmounts({ amount, rate, rateDate, moves, inverted = false }) {
	if (!(amount > 0) || !(rate > 0) || !rateDate || !moves) return { amount, rows: [] };
	let units = amount;
	while (units * rate < 1 && units < 1e12) units *= 1000;
	const rows = PAST_WINDOWS.flatMap((days) => {
		const move = moves[days];
		if (!move || !(move.from > 0) || move.toDate !== rateDate) return [];
		const then = units * (inverted ? 1 / move.from : move.from);
		return [{ days, date: move.fromDate, then, diff: units * rate - then }];
	});
	return { amount: units, rows };
}
