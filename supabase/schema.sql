-- Ache seu Filme: banco de dados (cole tudo no SQL Editor do Supabase e toque em Run)

-- Perfis (nome de usuário público)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (char_length(username) between 3 and 30),
  created_at timestamptz not null default now()
);

-- Cria o perfil automaticamente quando alguém se cadastra
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), 'usuario_' || substr(new.id::text, 1, 8)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Comentários sobre filmes e séries
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  media_type text not null default 'movie' check (media_type in ('movie', 'tv')),
  tmdb_id integer not null,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists comments_media_idx on public.comments (media_type, tmdb_id, created_at desc);

-- Listas
create table if not exists public.lists (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 500),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lists_user_idx on public.lists (user_id);
create index if not exists lists_public_idx on public.lists (is_public, created_at desc);

-- Filmes e séries dentro de cada lista
create table if not exists public.list_items (
  list_id bigint not null references public.lists on delete cascade,
  media_type text not null default 'movie' check (media_type in ('movie', 'tv')),
  tmdb_id integer not null,
  title text not null,
  poster_path text,
  release_date text,
  added_at timestamptz not null default now(),
  primary key (list_id, media_type, tmdb_id)
);

-- Segurança: cada um só mexe no que é seu; listas particulares só o dono vê
alter table public.profiles enable row level security;
alter table public.comments enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;

drop policy if exists "perfis visiveis" on public.profiles;
create policy "perfis visiveis" on public.profiles for select using (true);
drop policy if exists "editar meu perfil" on public.profiles;
create policy "editar meu perfil" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "comentarios visiveis" on public.comments;
create policy "comentarios visiveis" on public.comments for select using (true);
drop policy if exists "comentar" on public.comments;
create policy "comentar" on public.comments for insert with check (auth.uid() = user_id);
drop policy if exists "apagar meu comentario" on public.comments;
create policy "apagar meu comentario" on public.comments for delete using (auth.uid() = user_id);

drop policy if exists "ver listas" on public.lists;
create policy "ver listas" on public.lists for select using (is_public or auth.uid() = user_id);
drop policy if exists "criar lista" on public.lists;
create policy "criar lista" on public.lists for insert with check (auth.uid() = user_id);
drop policy if exists "editar minha lista" on public.lists;
create policy "editar minha lista" on public.lists for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "apagar minha lista" on public.lists;
create policy "apagar minha lista" on public.lists for delete using (auth.uid() = user_id);

drop policy if exists "ver itens" on public.list_items;
create policy "ver itens" on public.list_items for select using (
  exists (select 1 from public.lists l where l.id = list_id and (l.is_public or l.user_id = auth.uid()))
);
drop policy if exists "adicionar item" on public.list_items;
create policy "adicionar item" on public.list_items for insert with check (
  exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid())
);
drop policy if exists "remover item" on public.list_items;
create policy "remover item" on public.list_items for delete using (
  exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid())
);
