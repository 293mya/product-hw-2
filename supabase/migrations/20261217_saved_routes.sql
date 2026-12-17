create table if not exists public.saved_routes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  route jsonb not null check (jsonb_typeof(route) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists saved_routes_owner_idx on public.saved_routes(user_id, created_at desc);
alter table public.saved_routes enable row level security;

drop policy if exists "Owners manage routes" on public.saved_routes;
create policy "Owners manage routes" on public.saved_routes for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, delete on public.saved_routes to authenticated;
grant select, insert, update on public.profiles to authenticated;
revoke all on public.saved_routes from anon;
