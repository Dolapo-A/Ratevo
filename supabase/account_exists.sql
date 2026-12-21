-- Ratevo: lets the "Create account" page check whether an email already has
-- an account, so it can say "sign in instead" rather than quietly signing
-- that person in. Run once in Supabase → SQL Editor. Safe to run again.
--
-- Returns only true or false, never anything about the account. Only
-- finished accounts count (the code was entered at least once), so someone
-- who started creating an account and never entered the code can try again.
--
-- This does let anyone ask "is this email registered?", which the sign-in
-- page already answers ("we couldn't find an account"). Supabase's own
-- request rate limits apply to it.

create or replace function public.account_exists(check_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1
		from auth.users
		where lower(email) = lower(trim(check_email))
			and email_confirmed_at is not null
	);
$$;

revoke all on function public.account_exists(text) from public;
grant execute on function public.account_exists(text) to anon, authenticated;
