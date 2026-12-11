-- Próximo sábado, 15h, no fuso de São Paulo. Se essa hora já passou, cai no sábado seguinte.
with saturday as (
  select (
    date_trunc('week', now() at time zone 'America/Sao_Paulo')
    + interval '5 days'
    + interval '15 hours'
  ) at time zone 'America/Sao_Paulo' as moment
),
when_drop as (
  select case
    when moment > now() then moment
    else moment + interval '7 days'
  end as starts
  from saturday
),
created as (
  insert into public.drops (
    title,
    scheduled_for,
    starts_at,
    status,
    phase,
    whatsapp_group_url,
    keyword,
    claim_mode,
    read_seconds,
    dispute_seconds
  )
  select
    'Drop de sábado',
    starts,
    starts,
    'scheduled',
    'waiting',
    'https://chat.whatsapp.com/dropbrecho',
    'LACO',
    'keyword',
    30,
    30
  from when_drop
  returning id
),
catalog(position, name, price, size, measurements, keyword) as (
  values
    (1, 'Camisa de linho off-white', 89.00, 'M', 'Ombro 40 cm · busto 96 cm · comprimento 68 cm', 'laco'),
    (2, 'Vestido midi floral', 140.00, 'P', 'Busto 86 cm · cintura 70 cm · comprimento 112 cm', 'rosa'),
    (3, 'Calça reta jeans', 120.00, '38', 'Cintura 72 cm · quadril 96 cm · comprimento 98 cm', 'mesa'),
    (4, 'Blazer areia', 180.00, 'M', 'Ombro 42 cm · busto 100 cm · manga 60 cm', 'bolo'),
    (5, 'Saia plissada', 75.00, 'P', 'Cintura 68 cm · comprimento 52 cm', 'flor'),
    (6, 'Trench curto', 210.00, 'G', 'Ombro 44 cm · busto 108 cm · comprimento 80 cm', 'vento')
),
inserted_pieces as (
  insert into public.pieces (drop_id, position, name, price, size, measurements, keyword)
  select created.id, catalog.position, catalog.name, catalog.price, catalog.size, catalog.measurements, catalog.keyword
  from created
  cross join catalog
  returning id, position, name
)
insert into public.piece_photos (piece_id, position, alt)
select id, photo.position, name || ' · foto ' || photo.position
from inserted_pieces
cross join (values (1), (2)) as photo(position);

insert into public.participants (name, whatsapp, standing)
values
  ('Marina (prioridade reduzida)', '11911111111', 'reduced'),
  ('Número bloqueado', '11900000000', 'blocked');

-- Controles da barra Demo. Só o banco local usa este seed.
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

revoke all on function public.demo_release_countdown(bigint) from public, anon, authenticated;
revoke all on function public.demo_go_live(bigint) from public, anon, authenticated;
revoke all on function public.demo_reset(bigint) from public, anon, authenticated;
grant execute on function public.demo_release_countdown(bigint) to service_role;
grant execute on function public.demo_go_live(bigint) to service_role;
grant execute on function public.demo_reset(bigint) to service_role;
