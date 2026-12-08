-- Preparativos: tempo configurável antes da leitura, início manual do drop.

alter table public.drops
  add column if not exists prep_seconds integer not null default 300
    check (prep_seconds > 0);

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

  -- Início do drop é manual (Começar drop). Não auto-promove scheduled → live.

  if d.status <> 'live' or d.phase_ends_at is null or d.phase_ends_at > now() then
    return;
  end if;

  if d.phase = 'waiting' then
    update public.drops
    set phase = 'reading',
        current_position = 1,
        phase_ends_at = now() + make_interval(secs => d.read_seconds)
    where id = d.id;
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

create or replace function public.demo_go_live(p_drop_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  seconds integer;
begin
  select prep_seconds into seconds from public.drops where id = p_drop_id for update;
  update public.drops
  set status = 'live',
      phase = 'waiting',
      current_position = 1,
      starts_at = now(),
      phase_ends_at = now() + make_interval(secs => coalesce(seconds, 300))
  where id = p_drop_id;
end;
$$;

grant execute on function public.tick_drop(bigint) to service_role;
grant execute on function public.demo_go_live(bigint) to service_role;
