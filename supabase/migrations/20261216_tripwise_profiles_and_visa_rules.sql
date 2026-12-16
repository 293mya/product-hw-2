-- Tripwise demo: account-owned traveller profiles and public visa-rule records.
-- Apply through Supabase SQL Editor or the Supabase CLI.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  primary_citizenship text,
  second_citizenship text,
  residence_country text,
  passport_expiry_date date,
  has_travel_insurance boolean not null default false,
  diplomatic_passport boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users manage only their profile" on public.profiles;
create policy "Users manage only their profile"
  on public.profiles for all to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create table if not exists public.visa_rules (
  country_code text primary key,
  country_name text not null,
  rules jsonb not null,
  source_urls jsonb not null,
  last_verified date not null,
  updated_at timestamptz not null default now()
);

alter table public.visa_rules enable row level security;

drop policy if exists "Visa rules are readable" on public.visa_rules;
create policy "Visa rules are readable"
  on public.visa_rules for select to anon, authenticated using (true);

insert into public.visa_rules (country_code, country_name, rules, source_urls, last_verified)
values
  ('BR', 'Brazil',
   jsonb_build_object(
     'notice', 'Check entry and transit requirements before departure.',
     'passport', 'Passport validity may be required.',
     'transit', 'Airside transit rules depend on nationality and itinerary.'),
   jsonb_build_array('https://www.gov.br/mre/pt-br/assuntos/portal-consular/vistos'), current_date),
  ('AR', 'Argentina',
   jsonb_build_object(
     'notice', 'Check entry and transit requirements before departure.',
     'passport', 'Passport validity may be required.',
     'transit', 'Airside transit rules depend on nationality and itinerary.'),
   jsonb_build_array('https://www.cancilleria.gob.ar/en/services/visa'), current_date),
  ('IN', 'India',
   jsonb_build_object(
     'notice', 'Check entry and transit requirements before departure.',
     'passport', 'Passport validity may be required.',
     'transit', 'Airside transit rules depend on nationality and itinerary.'),
   jsonb_build_array('https://indianvisaonline.gov.in/'), current_date)
on conflict (country_code) do update set
  country_name = excluded.country_name,
  rules = excluded.rules,
  source_urls = excluded.source_urls,
  last_verified = excluded.last_verified,
  updated_at = now();
