-- B&B Manager schema (run in Supabase SQL Editor)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  property text not null check (property in ('Ground Floor','First Floor')),
  start_date date not null,
  days integer not null check (days between 1 and 365),
  guest_name text not null,
  phone text,
  notes text,
  amount numeric(12,2) not null default 0 check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.bookings enable row level security;

-- RLS policy names need table privileges in addition to policy access.
revoke all on table public.bookings from anon;
grant select, insert, update, delete on table public.bookings to authenticated;

-- Authenticated users can manage bookings. Create only your own login in Supabase Auth.
drop policy if exists "Authenticated users can read bookings" on public.bookings;
drop policy if exists "Authenticated users can insert bookings" on public.bookings;
drop policy if exists "Authenticated users can update bookings" on public.bookings;
drop policy if exists "Authenticated users can delete bookings" on public.bookings;
create policy "Authenticated users can read bookings" on public.bookings
 for select to authenticated using (true);
create policy "Authenticated users can insert bookings" on public.bookings
 for insert to authenticated with check (true);
create policy "Authenticated users can update bookings" on public.bookings
 for update to authenticated using (true) with check (true);
create policy "Authenticated users can delete bookings" on public.bookings
 for delete to authenticated using (true);
