-- ============================================================================
-- migracion_v11.sql · Ajustes de la aplicación (encabezado editable del registro)
-- Ejecutar una vez en Supabase > SQL Editor. Se puede repetir sin problema.
-- ============================================================================
-- funciones de ayuda (si ya existen, se dejan igual)
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;
create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and active)
$$;

create table if not exists public.ajustes(
  id text primary key,
  valor jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.ajustes enable row level security;
drop policy if exists aj_sel on public.ajustes;
drop policy if exists aj_ins on public.ajustes;
drop policy if exists aj_upd on public.ajustes;
create policy aj_sel on public.ajustes for select to authenticated using (public.is_active());
create policy aj_ins on public.ajustes for insert to authenticated with check (public.my_role() = 'admin');
create policy aj_upd on public.ajustes for update to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
grant select, insert, update on public.ajustes to authenticated;

insert into public.ajustes(id, valor) values
('registro', '{"codigo":"FPSEG-CTR39/1","edicion":"1","fecha":"2022-09-22","revision":"2026-01-27"}'::jsonb)
on conflict (id) do nothing;
