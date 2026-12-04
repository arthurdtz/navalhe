-- =====================================================
-- NAVALHE — Setup do Supabase
-- Rode uma vez em: Supabase > SQL Editor > New query > Run
--
-- Cria a tabela de favoritos e o bucket de imagens, com
-- regras RLS: cada pessoa só lê, cria e apaga o que é dela.
-- =====================================================

-- ─── TABELA ──────────────────────────────────────────────
create table if not exists public.favoritos (
  id          text        not null,
  user_id     uuid        not null default auth.uid()
                          references auth.users (id) on delete cascade,
  imagem_path text        not null,
  corte_nome  text        not null default '',
  origem_id   text,
  corte_obj   jsonb,
  rosto       text,
  estilo      text,
  servico     text,
  saved_at    timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.favoritos enable row level security;

-- Acesso pela API só para quem está logado, e só o que o app usa.
-- Funciona com ou sem a opção "Grant API access to new tables automatically".
revoke all on public.favoritos from anon, authenticated;
grant select, insert, delete on public.favoritos to authenticated;

drop policy if exists "favoritos: ler os meus"   on public.favoritos;
drop policy if exists "favoritos: criar os meus" on public.favoritos;
drop policy if exists "favoritos: apagar os meus" on public.favoritos;

create policy "favoritos: ler os meus" on public.favoritos
  for select to authenticated using (user_id = auth.uid());

create policy "favoritos: criar os meus" on public.favoritos
  for insert to authenticated
  with check (
    user_id = auth.uid()
    -- a imagem precisa estar na pasta da própria pessoa
    and imagem_path like auth.uid()::text || '/%'
  );

create policy "favoritos: apagar os meus" on public.favoritos
  for delete to authenticated using (user_id = auth.uid());

-- ─── STORAGE (imagens) ───────────────────────────────────
-- Bucket privado: só abre com o login do dono. Limite de 5 MB por imagem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('favoritos', 'favoritos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "fotos: ler as minhas"    on storage.objects;
drop policy if exists "fotos: enviar as minhas" on storage.objects;
drop policy if exists "fotos: trocar as minhas" on storage.objects;
drop policy if exists "fotos: apagar as minhas" on storage.objects;

-- O caminho é "<id do usuário>/<id do favorito>.jpg": a 1ª pasta tem de ser o próprio id.
create policy "fotos: ler as minhas" on storage.objects
  for select to authenticated
  using (bucket_id = 'favoritos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "fotos: enviar as minhas" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'favoritos' and (storage.foldername(name))[1] = auth.uid()::text);

-- upsert: true no app precisa também de update
create policy "fotos: trocar as minhas" on storage.objects
  for update to authenticated
  using (bucket_id = 'favoritos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "fotos: apagar as minhas" on storage.objects
  for delete to authenticated
  using (bucket_id = 'favoritos' and (storage.foldername(name))[1] = auth.uid()::text);
