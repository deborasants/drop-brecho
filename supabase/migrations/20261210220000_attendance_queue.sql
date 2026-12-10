-- Fila manual de atendimento depois que o Drop encerra.

alter table public.shop
  add column if not exists attendance_message_template text;

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'queue_entries'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%status%'
  loop
    execute format('alter table public.queue_entries drop constraint %I', constraint_name);
  end loop;
end $$;

alter table public.queue_entries
  add constraint queue_entries_status_check
  check (status in ('waiting', 'withdrawn', 'called', 'offered', 'skipped', 'sold'));

create table public.attendances (
  id bigint generated always as identity primary key,
  drop_id bigint not null references public.drops (id) on delete cascade,
  participant_id bigint not null references public.participants (id) on delete cascade,
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'sold', 'withdrew', 'closed')),
  message_prepared_at timestamptz,
  created_at timestamptz not null default now()
);

create index attendances_drop_id_idx on public.attendances (drop_id);
create index attendances_participant_id_idx on public.attendances (participant_id);

create unique index attendances_one_open
  on public.attendances (drop_id, participant_id)
  where status in ('not_started', 'in_progress');

create table public.attendance_items (
  id bigint generated always as identity primary key,
  attendance_id bigint not null references public.attendances (id) on delete cascade,
  piece_id bigint not null references public.pieces (id) on delete cascade,
  queue_entry_id bigint not null unique references public.queue_entries (id) on delete cascade,
  outcome text not null default 'pending' check (outcome in ('pending', 'sold', 'passed')),
  pass_reason text check (pass_reason is null or pass_reason in ('no_response', 'withdrew', 'declined')),
  destination text check (destination is null or destination in ('bag', 'ship_now')),
  fulfillment text check (
    fulfillment is null
    or fulfillment in ('in_bag', 'awaiting_shipment', 'shipped', 'received')
  ),
  created_at timestamptz not null default now(),
  unique (attendance_id, piece_id)
);

create index attendance_items_attendance_id_idx on public.attendance_items (attendance_id);
create index attendance_items_piece_id_idx on public.attendance_items (piece_id);

create unique index attendance_items_one_active_piece
  on public.attendance_items (piece_id)
  where outcome in ('pending', 'sold');

create table public.client_events (
  id bigint generated always as identity primary key,
  participant_id bigint not null references public.participants (id) on delete cascade,
  drop_id bigint not null references public.drops (id) on delete cascade,
  attendance_id bigint not null references public.attendances (id) on delete cascade,
  kind text not null check (kind in ('no_response', 'withdrew')),
  created_at timestamptz not null default now(),
  unique (attendance_id, kind)
);

create index client_events_participant_id_idx on public.client_events (participant_id);

alter table public.attendances enable row level security;
alter table public.attendance_items enable row level security;
alter table public.client_events enable row level security;

revoke all on table public.attendances, public.attendance_items, public.client_events
  from anon, authenticated;

grant select, insert, update, delete on table
  public.attendances,
  public.attendance_items,
  public.client_events
  to service_role;

create or replace function public.server_now()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.clock_timestamp();
$$;

revoke all on function public.server_now() from public, anon, authenticated;
grant execute on function public.server_now() to service_role;

create or replace function public.demo_reset(p_drop_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.attendances where drop_id = p_drop_id;
  delete from public.sales where drop_id = p_drop_id;
  delete from public.queue_entries
  where piece_id in (select id from public.pieces where drop_id = p_drop_id);

  update public.drops
  set status = 'scheduled',
      phase = 'waiting',
      current_position = 1,
      phase_ends_at = null,
      starts_at = scheduled_for
  where id = p_drop_id;
end;
$$;
