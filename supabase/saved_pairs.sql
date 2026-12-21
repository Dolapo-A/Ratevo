-- Ratevo: each signed-in person's saved currency pairs ("Your currencies").
--
-- Run once in Supabase → SQL Editor. Safe to run again.
--
-- The browser reads and writes this table directly with the publishable key.
-- That is only safe because of row-level security below: every query is
-- limited to rows whose user_id is the signed-in person's own id, which
-- Supabase takes from their login token, not from anything the browser sends.

create table if not exists public.saved_pairs (
	user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
	base text not null check (base ~ '^[A-Z]{3}$'),
	quote text not null check (quote ~ '^[A-Z]{3}$' and quote <> base),
	position integer not null default 0,
	created_at timestamptz not null default now(),
	primary key (user_id, base, quote)
);

alter table public.saved_pairs enable row level security;

-- Signed-in people only (the "authenticated" role); guests get nothing.
grant select, insert, update, delete on public.saved_pairs to authenticated;
revoke all on public.saved_pairs from anon;

drop policy if exists "Read own saved pairs" on public.saved_pairs;
create policy "Read own saved pairs" on public.saved_pairs
	for select to authenticated
	using ((select auth.uid()) = user_id);

drop policy if exists "Add own saved pairs" on public.saved_pairs;
create policy "Add own saved pairs" on public.saved_pairs
	for insert to authenticated
	with check ((select auth.uid()) = user_id);

drop policy if exists "Change own saved pairs" on public.saved_pairs;
create policy "Change own saved pairs" on public.saved_pairs
	for update to authenticated
	using ((select auth.uid()) = user_id)
	with check ((select auth.uid()) = user_id);

drop policy if exists "Remove own saved pairs" on public.saved_pairs;
create policy "Remove own saved pairs" on public.saved_pairs
	for delete to authenticated
	using ((select auth.uid()) = user_id);

-- At most 12 pairs per person, the same limit the app shows.
create or replace function public.saved_pairs_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
	if (select count(*) from public.saved_pairs where user_id = new.user_id) >= 12 then
		raise exception 'saved_pairs_limit' using errcode = 'check_violation';
	end if;
	return new;
end;
$$;

drop trigger if exists saved_pairs_limit on public.saved_pairs;
create trigger saved_pairs_limit
	before insert on public.saved_pairs
	for each row execute function public.saved_pairs_limit();
