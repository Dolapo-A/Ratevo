import { pairKey } from "./snapshot";

/**
 * The page's shared pair selection. The hero form, the dashboard's pair tabs,
 * the globe and the globe's keyboard picker all dispatch to one reducer, so
 * they always agree.
 *
 *   base, quote   the selected pair (any two currencies)
 *   shown         key of the stored pair the dashboard shows: the selection
 *                 when the snapshot has it, otherwise the last one it had
 *   pending       a currency picked on the globe, waiting for its partner
 */
export function initialSelection(snapshot) {
	const first = snapshot.pairs[0];
	return { base: first.base, quote: first.quote, shown: pairKey(first), pending: null };
}

export function selectionReducer(stored) {
	const has = (key) => stored.includes(key);
	const choose = (state, base, quote) => {
		if (!base || !quote || base === quote) return state;
		const key = `${base}-${quote}`;
		return { ...state, base, quote, pending: null, shown: has(key) ? key : state.shown };
	};
	return function reduce(state, action) {
		switch (action.type) {
			case "select":
				return choose(state, action.base, action.quote);
			case "setBase":
				return choose(state, action.code, action.code === state.quote ? state.base : state.quote);
			case "setQuote":
				return choose(state, action.code === state.base ? state.quote : state.base, action.code);
			case "swap":
				return choose(state, state.quote, state.base);
			case "pick":
				// Globe clicks: the first picks the base, the second the quote.
				if (!state.pending) return { ...state, pending: action.code };
				if (state.pending === action.code) return { ...state, pending: null };
				return choose(state, state.pending, action.code);
			case "cancelPick":
				return { ...state, pending: null };
			default:
				return state;
		}
	};
}
