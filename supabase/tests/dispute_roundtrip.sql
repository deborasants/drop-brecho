do $$
declare
  drop_id bigint;
  person_id bigint;
  entry_id bigint;
  wrong_accepted boolean := false;
begin
  select id into drop_id from public.drops order by id limit 1;

  update public.drops
  set status = 'live',
      phase = 'dispute',
      current_position = 1,
      starts_at = now(),
      phase_ends_at = now() + interval '2 minutes'
  where id = drop_id;

  insert into public.participants (name, whatsapp)
  values ('Helena teste', '11988887777')
  returning id into person_id;

  begin
    perform public.join_with_keyword(person_id, 'errada');
    wrong_accepted := true;
  exception
    when others then
      if sqlerrm not like '%Palavra-chave incorreta%' then
        raise;
      end if;
  end;

  if wrong_accepted then
    raise exception 'palavra errada entrou na fila';
  end if;

  entry_id := public.join_with_keyword(person_id, 'laco');
  if entry_id is null then
    raise exception 'palavra certa nao entrou na fila';
  end if;

  perform public.withdraw_entry(entry_id, person_id);

  if not exists (
    select 1 from public.queue_entries
    where id = entry_id and status = 'withdrawn'
  ) then
    raise exception 'desistencia nao ficou no historico';
  end if;

  perform public.demo_reset(drop_id);
  delete from public.participants where id = person_id;

  if exists (select 1 from public.queue_entries) then
    raise exception 'reset nao limpou a fila';
  end if;

  if (select status from public.drops where id = drop_id) <> 'scheduled' then
    raise exception 'reset nao devolveu o drop para agendado';
  end if;

  if has_table_privilege('anon', 'public.participants', 'select') then
    raise exception 'anon ainda consegue ler telefones';
  end if;

  if not has_table_privilege('anon', 'public.pieces', 'select') then
    raise exception 'anon nao consegue ler as pecas';
  end if;
end $$;
