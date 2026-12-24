-- Booth selling: event types, the host's fee, and money taken at the booth.

alter table public.events
  add column event_type text not null default 'wedding'
    check (event_type in ('wedding', 'birthday', 'popup', 'other')),
  add column host_fee_paise integer not null default 0 check (host_fee_paise >= 0);

-- One row per payment a guest makes at the booth. The id comes from the
-- booth device, so sending the same payment twice after a lost signal
-- can't count it twice.
create table public.guest_payments (
  id            uuid primary key,
  event_id      uuid not null references public.events (id) on delete cascade,
  guest_id      uuid not null references public.guests (id) on delete cascade,
  amount_paise  integer not null check (amount_paise > 0),
  method        text not null check (method in ('cash', 'upi')),
  paid_at       timestamptz not null,
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now()
);

create index guest_payments_event_id_idx on public.guest_payments (event_id);

alter table public.guest_payments enable row level security;

create policy "members manage booth payments"
  on public.guest_payments for all
  to authenticated
  using ((select public.is_event_member(event_id)))
  with check ((select public.is_event_member(event_id)));

create trigger guest_payments_guest_matches_event
  before insert or update of guest_id, event_id on public.guest_payments
  for each row execute function public.photo_guest_matches_event();
