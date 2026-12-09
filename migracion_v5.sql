-- =====================================================================
-- MIGRACION v5 · Fichas de maquina (cuestionario FC-SE)  (repetible)
-- Ejecutar en Supabase > SQL Editor despues de v3 y v4.
-- Una ficha por maquina: energias, puntos de consignacion, fotos, etc.
-- Solo el admin la edita; todos los usuarios activos la consultan.
-- =====================================================================
create table if not exists fichas (
  machine_id uuid primary key references machines(id) on delete cascade,
  data jsonb not null default '{}',
  status text not null default 'borrador' check (status in ('borrador','completa')),
  edition int not null default 1,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table fichas enable row level security;
drop policy if exists fichas_sel on fichas;
create policy fichas_sel on fichas for select to authenticated using (is_active());
drop policy if exists fichas_adm on fichas;
create policy fichas_adm on fichas for all to authenticated
  using (my_role() = 'admin') with check (my_role() = 'admin');
grant select, insert, update, delete on fichas to authenticated;

create or replace function public.fichas_touch() returns trigger
language plpgsql as $$
begin new.updated_at := now(); new.updated_by := coalesce(auth.uid(), new.updated_by); return new; end $$;
drop trigger if exists trg_fichas_touch on fichas;
create trigger trg_fichas_touch before insert or update on fichas
  for each row execute function public.fichas_touch();
