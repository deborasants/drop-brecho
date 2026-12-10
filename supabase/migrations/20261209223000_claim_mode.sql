-- Botão Quero ou palavra-chave aleatória por peça.

alter table public.drops
  add column if not exists claim_mode text not null default 'button'
    check (claim_mode in ('button', 'keyword'));

alter table public.pieces
  add column if not exists keyword text;

update public.drops
set claim_mode = 'keyword'
where lower(btrim(keyword)) <> 'quero';

with vocab(ord, word) as (
  select i, w
  from unnest(array[
    'amor', 'anel', 'arco', 'asa', 'ave', 'azul', 'bala', 'banco', 'barco', 'belo',
    'bico', 'boa', 'boca', 'bolo', 'bota', 'brasa', 'brilho', 'cabo', 'cacho', 'cafe',
    'caixa', 'calma', 'canoa', 'canto', 'capa', 'casa', 'cedo', 'ceu', 'cha', 'chave',
    'chuva', 'ciclo', 'claro', 'cobra', 'coco', 'copo', 'corpo', 'couro', 'cravo', 'dente',
    'doce', 'dono', 'duna', 'fada', 'fardo', 'farol', 'favo', 'feno', 'festa', 'fita',
    'flor', 'fogo', 'folha', 'forno', 'fruta', 'galo', 'gato', 'gelo', 'grama', 'hora',
    'janela', 'lago', 'laco', 'leite', 'leoa', 'livro', 'lobo', 'louca', 'lua', 'luz',
    'maca', 'mago', 'mala', 'mapa', 'mar', 'mel', 'mesa', 'milho', 'moeda', 'molho',
    'monte', 'morro', 'navio', 'ninho', 'noite', 'nuvem', 'olho', 'onda', 'ouro', 'ovo',
    'pao', 'pato', 'pedra', 'peixe', 'pelo', 'pena', 'pente', 'pera', 'pista', 'ponte',
    'porco', 'porta', 'pote', 'prato', 'pulo', 'raio', 'ramo', 'rede', 'rei', 'rio',
    'roda', 'rosa', 'rua', 'sabao', 'sapo', 'seda', 'selo', 'sol', 'sonho', 'sopa',
    'suco', 'tarde', 'tela', 'tempo', 'tigre', 'toca', 'trigo', 'uva', 'vaca', 'vaso',
    'vela', 'vento', 'verde', 'vida', 'vidro', 'vinho', 'viola', 'voo'
  ]) with ordinality as t(w, i)
),
targets as (
  select pieces.id, row_number() over (partition by pieces.drop_id order by pieces.position) as n
  from public.pieces
  join public.drops on drops.id = pieces.drop_id
  where drops.claim_mode = 'keyword'
)
update public.pieces as piece
set keyword = vocab.word
from targets
join vocab on vocab.ord = ((targets.n - 1) % (select count(*) from vocab)) + 1
where piece.id = targets.id
  and piece.keyword is null;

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
  piece_keyword text;
  existing_id bigint;
  existing_status text;
  snapshot text;
  created_id bigint;
  folded_input text;
  folded_piece text;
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

  select id, keyword into current_piece_id, piece_keyword
  from public.pieces
  where drop_id = d.id and position = d.current_position;

  if current_piece_id is null then
    raise exception 'Peça não encontrada';
  end if;

  if d.claim_mode = 'keyword' then
    folded_input := translate(
      lower(btrim(coalesce(p_keyword, ''))),
      'áàâãäéèêëíìîïóòôõöúùûüç',
      'aaaaaeeeeiiiiooooouuuuc'
    );
    folded_piece := translate(
      lower(btrim(coalesce(piece_keyword, ''))),
      'áàâãäéèêëíìîïóòôõöúùûüç',
      'aaaaaeeeeiiiiooooouuuuc'
    );
    if piece_keyword is null or folded_input = '' or folded_input is distinct from folded_piece then
      raise exception 'Palavra-chave incorreta';
    end if;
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
