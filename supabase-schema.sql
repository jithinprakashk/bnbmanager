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
  number_of_people integer check (number_of_people between 1 and 100),
  advance_paid numeric(12,2) check (advance_paid >= 0),
  remaining_amount numeric(12,2) check (remaining_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bookings add column if not exists number_of_people integer;
alter table public.bookings add column if not exists advance_paid numeric(12,2);
alter table public.bookings add column if not exists remaining_amount numeric(12,2);

alter table public.bookings drop constraint if exists bookings_number_of_people_check;
alter table public.bookings add constraint bookings_number_of_people_check
  check (number_of_people is null or number_of_people between 1 and 100);
alter table public.bookings drop constraint if exists bookings_advance_paid_check;
alter table public.bookings add constraint bookings_advance_paid_check
  check (advance_paid is null or advance_paid >= 0);
alter table public.bookings drop constraint if exists bookings_remaining_amount_check;
alter table public.bookings add constraint bookings_remaining_amount_check
  check (remaining_amount is null or remaining_amount >= 0);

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

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('Cleaning charge GF','Cleaning charge FF','Outside cleaning','Daily cleaning charge')),
  expense_date date not null,
  amount numeric(12,2) not null check (amount >= 0),
  created_at timestamptz not null default now()
);
alter table public.expenses enable row level security;
drop policy if exists "Authenticated users can read expenses" on public.expenses;
drop policy if exists "Authenticated users can insert expenses" on public.expenses;
drop policy if exists "Authenticated users can update expenses" on public.expenses;
drop policy if exists "Authenticated users can delete expenses" on public.expenses;
create policy "Authenticated users can read expenses" on public.expenses for select to authenticated using (true);
create policy "Authenticated users can insert expenses" on public.expenses for insert to authenticated with check (true);
create policy "Authenticated users can update expenses" on public.expenses for update to authenticated using (true) with check (true);
create policy "Authenticated users can delete expenses" on public.expenses for delete to authenticated using (true);
grant select, insert, update, delete on table public.expenses to authenticated;
revoke all on table public.expenses from anon;
