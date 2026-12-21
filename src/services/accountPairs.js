import { MAX_PAIRS, normalisePairs, pairKey } from "./savedPairs";

/**
 * Saved pairs for a signed-in person, in the Supabase `saved_pairs` table
 * (see supabase/saved_pairs.sql).
 *
 * The browser talks to the table directly. Row-level security limits every
 * query to the signed-in person's own rows, so none of these calls name a
 * user: Supabase fills `user_id` from the login token.
 *
 * Each call resolves to `{ pairs }` or `{ error }` rather than throwing.
 */

const TABLE = "saved_pairs";

export async function fetchAccountPairs(client) {
	const { data, error } = await client
		.from(TABLE)
		.select("base, quote, position")
		.order("position", { ascending: true })
		.order("created_at", { ascending: true });
	if (error) return { error };
	return { pairs: normalisePairs(data) };
}

export async function addAccountPair(client, pair, position) {
	const { error } = await client
		.from(TABLE)
		.upsert({ base: pair.base, quote: pair.quote, position }, { onConflict: "user_id,base,quote", ignoreDuplicates: true });
	return { error: error ?? null };
}

export async function removeAccountPair(client, pair) {
	const { error } = await client.from(TABLE).delete().eq("base", pair.base).eq("quote", pair.quote);
	return { error: error ?? null };
}

/**
 * Which of this browser's pairs to copy into the account: the ones the
 * account doesn't have yet, in their order, without going over the limit.
 */
export function pairsToImport(accountPairs, localPairs) {
	const have = new Set(accountPairs.map(pairKey));
	const room = Math.max(0, MAX_PAIRS - accountPairs.length);
	return normalisePairs(localPairs)
		.filter((p) => !have.has(pairKey(p)))
		.slice(0, room)
		.map((p, i) => ({ ...p, position: accountPairs.length + i }));
}

export async function importAccountPairs(client, rows) {
	if (!rows.length) return { error: null };
	const { error } = await client
		.from(TABLE)
		.upsert(
			rows.map(({ base, quote, position }) => ({ base, quote, position })),
			{ onConflict: "user_id,base,quote", ignoreDuplicates: true }
		);
	return { error: error ?? null };
}
