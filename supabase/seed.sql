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
