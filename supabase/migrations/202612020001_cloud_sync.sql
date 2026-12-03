-- CaloriApp: una fila privada por cuenta para guardar el respaldo de la aplicación.
-- Ejecutar en Supabase SQL Editor. Es seguro volver a ejecutar esta migración.

create table if not exists public.user_app_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_app_data enable row level security;

grant select, insert, update on table public.user_app_data to authenticated;

drop policy if exists "Cada usuario consulta sus datos" on public.user_app_data;
create policy "Cada usuario consulta sus datos"
  on public.user_app_data
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Cada usuario guarda sus datos" on public.user_app_data;
create policy "Cada usuario guarda sus datos"
  on public.user_app_data
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Cada usuario actualiza sus datos" on public.user_app_data;
create policy "Cada usuario actualiza sus datos"
  on public.user_app_data
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
