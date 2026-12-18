-- v10 · Uso de la IA de imágenes (límite diario por usuario)
-- Ejecutar una vez en Supabase > SQL Editor.
create table if not exists public.ia_uso (
  id bigserial primary key,
  user_id uuid not null,
  kind text,
  created_at timestamptz not null default now()
);
create index if not exists ia_uso_dia on public.ia_uso (created_at, user_id);
-- Sin políticas: solo la función (service role) lee y escribe. Nadie desde la web.
alter table public.ia_uso enable row level security;
