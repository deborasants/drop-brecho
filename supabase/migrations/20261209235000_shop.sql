create table public.shop (
  id integer primary key default 1 check (id = 1),
  accent text not null default '#9c4a32',
  ink text not null default '#241c18',
  paper text not null default '#f6f1ea',
  logo_path text,
  updated_at timestamptz not null default now()
);

insert into public.shop (id) values (1);

alter table public.shop enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop',
  'shop',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;
