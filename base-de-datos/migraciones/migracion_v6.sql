-- Guía LOTO (guia.html): documentos de la guía de Sagunto
create table if not exists public.guia_docs(
  col text not null, id text not null, data jsonb not null default '{}'::jsonb,
  updated_by uuid, updated_at timestamptz default now(),
  primary key(col,id));
alter table public.guia_docs enable row level security;
drop policy if exists guia_sel on public.guia_docs;
drop policy if exists guia_all on public.guia_docs;
create policy guia_sel on public.guia_docs for select to authenticated using (public.is_active());
create policy guia_all on public.guia_docs for all to authenticated
  using (public.my_role()='admin') with check (public.my_role()='admin');
grant select, insert, update, delete on public.guia_docs to authenticated;
