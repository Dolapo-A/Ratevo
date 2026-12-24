/**
 * "Tell me when alerts launch", in the Supabase `alert_launch_requests` table
 * (see supabase/alert_launch_requests.sql). A row means the signed-in person
 * asked. Row-level security limits every call to their own row, and Supabase
 * fills `user_id` from the login token.
 *
 * Each call resolves to `{ asked }` or `{ error }` rather than throwing.
 */
const TABLE = "alert_launch_requests";

export async function fetchAlertRequest(client) {
	const { data, error } = await client.from(TABLE).select("user_id").limit(1);
	if (error) return { error };
	return { asked: data.length > 0 };
}

export async function addAlertRequest(client) {
	const { error } = await client.from(TABLE).insert({});
	// 23505: they had already asked, which is what they want.
	if (error && error.code !== "23505") return { error };
	return { asked: true };
}

export async function removeAlertRequest(client, userId) {
	const { error } = await client.from(TABLE).delete().eq("user_id", userId);
	if (error) return { error };
	return { asked: false };
}
