-- Detalhe opcional da peça, preenchido pela loja.

alter table public.pieces
  add column if not exists details text not null default '';
