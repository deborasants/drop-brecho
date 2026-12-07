-- Drop Brechó: catálogo, disputa por palavra-chave, fila e histórico.

create table public.drops (
  id bigint generated always as identity primary key,
  title text not null,
  scheduled_for timestamptz not null,
  starts_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended')),
  phase text not null default 'waiting' check (phase in ('waiting', 'reading', 'dispute', 'done')),
  phase_ends_at timestamptz,
  current_position integer not null default 1 check (current_position >= 1),
  whatsapp_group_url text not null,
  keyword text not null,
  read_seconds integer not null default 30 check (read_seconds > 0),
  dispute_seconds integer not null default 30 check (dispute_seconds > 0),
  created_at timestamptz not null default now()
);

create table public.pieces (
  id bigint generated always as identity primary key,
  drop_id bigint not null references public.drops (id) on delete cascade,
  position integer not null check (position >= 1),
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  size text not null,
  measurements text not null,
  unique (drop_id, position)
);

create index pieces_drop_id_idx on public.pieces (drop_id);

create table public.piece_photos (
  id bigint generated always as identity primary key,
  piece_id bigint not null references public.pieces (id) on delete cascade,
  position integer not null check (position >= 1),
  alt text not null,
  unique (piece_id, position)
);

create index piece_photos_piece_id_idx on public.piece_photos (piece_id);

create table public.participants (
  id bigint generated always as identity primary key,
  name text not null,
  whatsapp text not null unique,
  standing text not null default 'ok' check (standing in ('ok', 'reduced', 'blocked')),
  created_at timestamptz not null default now()
);

create table public.queue_entries (
  id bigint generated always as identity primary key,
  piece_id bigint not null references public.pieces (id) on delete cascade,
  participant_id bigint not null references public.participants (id) on delete cascade,
  display_name text not null,
  standing text not null check (standing in ('normal', 'reduced')),
  status text not null default 'waiting' check (status in ('waiting', 'withdrawn', 'called')),
  joined_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  unique (piece_id, participant_id)
);

create index queue_entries_participant_id_idx on public.queue_entries (participant_id);
create index queue_entries_piece_status_joined_idx
  on public.queue_entries (piece_id, status, joined_at);

create table public.sales (
  id bigint generated always as identity primary key,
  drop_id bigint not null references public.drops (id) on delete cascade,
  piece_id bigint not null references public.pieces (id) on delete cascade,
  participant_id bigint not null references public.participants (id) on delete cascade,
  queue_entry_id bigint not null unique references public.queue_entries (id) on delete cascade,
  called_at timestamptz not null default now()
);

create index sales_drop_id_idx on public.sales (drop_id);
create index sales_piece_id_idx on public.sales (piece_id);
create index sales_participant_id_idx on public.sales (participant_id);

alter table public.drops enable row level security;
alter table public.pieces enable row level security;
alter table public.piece_photos enable row level security;
alter table public.participants enable row level security;
alter table public.queue_entries enable row level security;
alter table public.sales enable row level security;

grant select on public.drops, public.pieces, public.piece_photos, public.queue_entries
  to anon, authenticated;

grant select, insert, update, delete on
  public.drops,
  public.pieces,
  public.piece_photos,
  public.participants,
  public.queue_entries,
  public.sales
  to service_role;

grant usage, select on all sequences in schema public to service_role;

create policy drops_public_read on public.drops
  for select to anon, authenticated
  using (true);

create policy pieces_public_read on public.pieces
  for select to anon, authenticated
  using (true);

create policy piece_photos_public_read on public.piece_photos
  for select to anon, authenticated
  using (true);

create policy queue_entries_public_read on public.queue_entries
  for select to anon, authenticated
  using (true);

alter publication supabase_realtime add table public.drops;
alter publication supabase_realtime add table public.pieces;
alter publication supabase_realtime add table public.queue_entries;

create or replace function public.tick_drop(p_drop_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  d public.drops%rowtype;
  piece_count integer;
begin
  select * into d from public.drops where id = p_drop_id for update;
  if not found then
    return;
  end if;

  if d.status = 'scheduled' and d.starts_at <= now() then
    update public.drops
    set status = 'live',
        phase = 'reading',
        current_position = 1,
        phase_ends_at = now() + make_interval(secs => d.read_seconds)
    where id = d.id;
    return;
  end if;

  if d.status <> 'live' or d.phase_ends_at is null or d.phase_ends_at > now() then
    return;
  end if;

  if d.phase = 'reading' then
    update public.drops
    set phase = 'dispute',
        phase_ends_at = now() + make_interval(secs => d.dispute_seconds)
    where id = d.id;
    return;
  end if;

  if d.phase = 'dispute' then
    select count(*) into piece_count from public.pieces where drop_id = d.id;
    if d.current_position >= piece_count then
      update public.drops
      set status = 'ended', phase = 'done', phase_ends_at = null
      where id = d.id;
    else
      update public.drops
      set current_position = d.current_position + 1,
          phase = 'reading',
          phase_ends_at = now() + make_interval(secs => d.read_seconds)
      where id = d.id;
    end if;
  end if;
end;
$$;

create or replace function public.join_with_keyword(
  p_participant_id bigint,
  p_keyword text
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  d public.drops%rowtype;
  person public.participants%rowtype;
  current_piece_id bigint;
  existing_id bigint;
  existing_status text;
  snapshot text;
  created_id bigint;
begin
  select * into person from public.participants where id = p_participant_id for update;
  if not found then
    raise exception 'Participante não encontrada';
  end if;
  if person.standing = 'blocked' then
    raise exception 'Seu número está na lista negra deste Drop';
  end if;

  select * into d
  from public.drops
  where status = 'live'
  order by id desc
  limit 1
  for update;

  if not found then
    raise exception 'Não há um Drop ao vivo';
  end if;
  if d.phase <> 'dispute' or d.phase_ends_at is null or d.phase_ends_at <= now() then
    raise exception 'A disputa desta peça ainda não está aberta';
  end if;
  if lower(btrim(p_keyword)) is distinct from lower(btrim(d.keyword)) then
    raise exception 'Palavra-chave incorreta';
  end if;

  select id into current_piece_id
  from public.pieces
  where drop_id = d.id and position = d.current_position;

  if current_piece_id is null then
    raise exception 'Peça não encontrada';
  end if;

  select id, status into existing_id, existing_status
  from public.queue_entries
  where piece_id = current_piece_id and participant_id = person.id
  for update;

  if existing_status = 'called' then
    raise exception 'Sua vaga nesta peça já foi chamada no WhatsApp';
  end if;
  if existing_status = 'waiting' then
    return existing_id;
  end if;

  snapshot := case when person.standing = 'reduced' then 'reduced' else 'normal' end;

  if existing_id is not null then
    update public.queue_entries
    set status = 'waiting',
        standing = snapshot,
        display_name = person.name,
        joined_at = now(),
        withdrawn_at = null
    where id = existing_id
    returning id into created_id;
    return created_id;
  end if;

  insert into public.queue_entries (piece_id, participant_id, display_name, standing, status)
  values (current_piece_id, person.id, person.name, snapshot, 'waiting')
  returning id into created_id;

  return created_id;
end;
$$;

create or replace function public.withdraw_entry(
  p_entry_id bigint,
  p_participant_id bigint
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.queue_entries
  set status = 'withdrawn', withdrawn_at = now()
  where id = p_entry_id
    and participant_id = p_participant_id
    and status = 'waiting';

  if not found then
    raise exception 'Não foi possível desistir desta posição';
  end if;
end;
$$;

create or replace function public.demo_release_countdown(p_drop_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.drops
  set status = 'scheduled',
      phase = 'waiting',
      current_position = 1,
      phase_ends_at = null,
      starts_at = now() + interval '5 minutes'
  where id = p_drop_id;
end;
$$;

create or replace function public.demo_go_live(p_drop_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  seconds integer;
begin
  select read_seconds into seconds from public.drops where id = p_drop_id for update;
  update public.drops
  set status = 'live',
      phase = 'reading',
      current_position = 1,
      starts_at = now(),
      phase_ends_at = now() + make_interval(secs => seconds)
  where id = p_drop_id;
end;
$$;

create or replace function public.demo_reset(p_drop_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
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

revoke all on function public.tick_drop(bigint) from public, anon, authenticated;
revoke all on function public.join_with_keyword(bigint, text) from public, anon, authenticated;
revoke all on function public.withdraw_entry(bigint, bigint) from public, anon, authenticated;
revoke all on function public.demo_release_countdown(bigint) from public, anon, authenticated;
revoke all on function public.demo_go_live(bigint) from public, anon, authenticated;
revoke all on function public.demo_reset(bigint) from public, anon, authenticated;

grant execute on function public.tick_drop(bigint) to service_role;
grant execute on function public.join_with_keyword(bigint, text) to service_role;
grant execute on function public.withdraw_entry(bigint, bigint) to service_role;
grant execute on function public.demo_release_countdown(bigint) to service_role;
grant execute on function public.demo_go_live(bigint) to service_role;
grant execute on function public.demo_reset(bigint) to service_role;
