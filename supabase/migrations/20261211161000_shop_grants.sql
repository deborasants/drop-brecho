-- shop nasceu com RLS e sem GRANT. No projeto hospedado o service_role
-- não herda privilégio automático, então atualizar a mensagem padrão
-- responde "permission denied for table shop".

revoke all on table public.shop from anon, authenticated;

grant select, insert, update, delete on table public.shop to service_role;
