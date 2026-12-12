-- Lumen Studio · base de datos en Supabase
-- Copia TODO este archivo en Supabase → SQL Editor → New query → Run.
-- Se puede correr más de una vez sin romper nada.

-- 1) Perfil de cada cuenta (pensado para la prueba gratis y los pagos).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  church_name text,
  plan text not null default 'trial',            -- trial | active | expired
  trial_ends_at timestamptz default (now() + interval '14 days'),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "perfil: leer el mío" on public.profiles;
create policy "perfil: leer el mío" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

-- Solo se puede cambiar el nombre de la iglesia (el plan lo cambiarán los pagos).
drop policy if exists "perfil: editar el mío" on public.profiles;
create policy "perfil: editar el mío" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
revoke update on public.profiles from authenticated;
grant update (church_name) on public.profiles to authenticated;

-- Crea el perfil automáticamente al registrarse.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, church_name)
  values (new.id, new.raw_user_meta_data ->> 'church_name')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- 2) Canciones de cada cuenta (se sincronizan entre la PC, el iPad y el celular).
create table if not exists public.songs (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  id text not null,
  data jsonb not null,            -- la canción completa (título, letra, formato…)
  updated_at bigint not null,     -- milisegundos; gana el cambio más reciente
  deleted boolean not null default false,
  primary key (user_id, id)
);
alter table public.songs enable row level security;

drop policy if exists "canciones: solo las mías" on public.songs;
create policy "canciones: solo las mías" on public.songs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Avisar al instante a los otros aparatos cuando cambia una canción.
do $$ begin
  alter publication supabase_realtime add table public.songs;
exception when duplicate_object then null;
end $$;

-- 3) Control remoto: cada cuenta tiene su propio canal privado «lumen:<id>».
drop policy if exists "control remoto: escuchar mi canal" on realtime.messages;
create policy "control remoto: escuchar mi canal" on realtime.messages
  for select to authenticated
  using (realtime.topic() = 'lumen:' || (select auth.uid())::text);

drop policy if exists "control remoto: enviar a mi canal" on realtime.messages;
create policy "control remoto: enviar a mi canal" on realtime.messages
  for insert to authenticated
  with check (realtime.topic() = 'lumen:' || (select auth.uid())::text);
