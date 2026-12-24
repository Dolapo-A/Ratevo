-- Ratevo: who asked to be emailed once, when alerts launch.
--
-- Run once in Supabase → SQL Editor, before releasing the Alerts page that uses
-- it. Safe to run again.
--
-- A row means "this person pressed Tell me when alerts launch". Creating an
-- account never adds one, and "Don't email me" deletes it. The address isn't
-- copied here: it stays in auth.users, so it is always the current one and goes
-- when the account goes.
--
-- The browser reads and writes this table directly with the publishable key,
-- which is safe because row-level security limits every query to the signed-in
-- person's own row.
--
-- When alerts launch, this lists who to email (run it in the SQL Editor):
--   select u.email from public.alert_launch_requests r join auth.users u on u.id = r.user_id;

create table if not exists public.alert_launch_requests (
	user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
	created_at timestamptz not null default now()
);

alter table public.alert_launch_requests enable row level security;

revoke all on public.alert_launch_requests from anon, authenticated;
grant select, insert, delete on public.alert_launch_requests to authenticated;

drop policy if exists "Read own launch request" on public.alert_launch_requests;
create policy "Read own launch request" on public.alert_launch_requests
	for select to authenticated
	using ((select auth.uid()) = user_id);

drop policy if exists "Add own launch request" on public.alert_launch_requests;
create policy "Add own launch request" on public.alert_launch_requests
	for insert to authenticated
	with check ((select auth.uid()) = user_id);

drop policy if exists "Remove own launch request" on public.alert_launch_requests;
create policy "Remove own launch request" on public.alert_launch_requests
	for delete to authenticated
	using ((select auth.uid()) = user_id);
