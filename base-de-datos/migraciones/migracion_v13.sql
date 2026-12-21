-- =====================================================================
-- LockLoto · migración v13 · PIN personal por firmante
-- EJECUTAR SOLO en el proyecto Supabase de LockLoto (oblslokypnbltqkftcra).
-- Requiere schema.sql y v3…v12 (usa ajustes de v11, firmantes de v4).
-- Es idempotente. Al empezar «PIN obligatorio» queda APAGADO: los firmantes
-- sin PIN siguen firmando como hasta ahora. Los que tengan PIN lo necesitan.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- 1) Datos
alter table public.firmantes add column if not exists con_pin boolean not null default false;
alter table public.firmantes add column if not exists fallos int not null default 0;
alter table public.firmantes add column if not exists bloqueado_hasta timestamptz;
alter table public.permits   add column if not exists sign_token uuid;   -- entrada transitoria (la consume el trigger)

create table if not exists public.firmante_pins (
  firmante_id uuid primary key references public.firmantes(id) on delete cascade,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.firma_tokens (
  id uuid primary key default gen_random_uuid(),
  firmante_id uuid not null references public.firmantes(id) on delete cascade,
  permit_id uuid not null,
  user_id uuid default auth.uid(),
  expires_at timestamptz not null,
  used boolean not null default false
);
-- nadie las lee ni escribe desde la web: solo las funciones de abajo
alter table public.firmante_pins enable row level security;
alter table public.firma_tokens  enable row level security;
revoke all on public.firmante_pins, public.firma_tokens from anon, authenticated;

insert into public.ajustes (id, valor) values ('pin', '{"obligatorio": false}'::jsonb)
  on conflict (id) do nothing;

-- 2) El administrador asigna o cambia el PIN (6 dígitos)
create or replace function public.firmante_set_pin(p_firmante uuid, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not (public.is_active() and public.my_role() = 'admin') then raise exception 'Solo el administrador puede asignar PIN'; end if;
  if p_pin !~ '^[0-9]{6}$' then raise exception 'El PIN debe tener 6 dígitos'; end if;
  if not exists (select 1 from public.firmantes where id = p_firmante) then raise exception 'Firmante no encontrado'; end if;
  insert into public.firmante_pins (firmante_id, pin_hash) values (p_firmante, crypt(p_pin, gen_salt('bf', 10)))
    on conflict (firmante_id) do update set pin_hash = excluded.pin_hash, updated_at = now();
  update public.firmantes set con_pin = true, fallos = 0, bloqueado_hasta = null where id = p_firmante;
end $$;

create or replace function public.firmante_desbloquear(p_firmante uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_active() and public.my_role() = 'admin') then raise exception 'Solo el administrador'; end if;
  update public.firmantes set fallos = 0, bloqueado_hasta = null where id = p_firmante;
end $$;

-- 3) Comprobar el PIN: devuelve un código de un solo uso (2 min) ligado a firmante + parte
create or replace function public.verificar_pin(p_firmante uuid, p_permit uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare f public.firmantes%rowtype; h text; tk uuid; obl boolean;
begin
  if not public.is_active() then return jsonb_build_object('ok', false, 'error', 'Usuario no activo'); end if;
  select * into f from public.firmantes where id = p_firmante and active;
  if not found then return jsonb_build_object('ok', false, 'error', 'Firmante no válido'); end if;
  select coalesce((valor->>'obligatorio')::boolean, false) into obl from public.ajustes where id = 'pin';
  select pin_hash into h from public.firmante_pins where firmante_id = p_firmante;
  if h is null then
    if coalesce(obl, false) then return jsonb_build_object('ok', false, 'error', f.full_name || ' aún no tiene PIN. Pide al administrador que se lo asigne.'); end if;
    return jsonb_build_object('ok', true, 'token', null);   -- periodo de transición
  end if;
  if f.bloqueado_hasta is not null and f.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'bloqueado', true,
      'error', 'El firmante ' || f.full_name || ' está bloqueado por intentos fallidos. Prueba más tarde o pide al administrador que lo desbloquee.');
  end if;
  if crypt(coalesce(p_pin, ''), h) <> h then
    update public.firmantes set
      fallos = case when fallos + 1 >= 5 then 0 else fallos + 1 end,
      bloqueado_hasta = case when fallos + 1 >= 5 then now() + interval '15 minutes' else bloqueado_hasta end
      where id = p_firmante returning fallos into f.fallos;
    if f.fallos = 0 then return jsonb_build_object('ok', false, 'bloqueado', true, 'error', 'PIN incorrecto. Firmante bloqueado 15 minutos.'); end if;
    return jsonb_build_object('ok', false, 'error', 'PIN incorrecto. Te quedan ' || (5 - f.fallos) || ' intento(s).');
  end if;
  update public.firmantes set fallos = 0, bloqueado_hasta = null where id = p_firmante;
  delete from public.firma_tokens where expires_at < now() - interval '1 day';
  insert into public.firma_tokens (firmante_id, permit_id, expires_at)
    values (p_firmante, p_permit, now() + interval '2 minutes') returning id into tk;
  return jsonb_build_object('ok', true, 'token', tk);
end $$;

-- 4) El servidor exige el código al firmar (se ejecuta ANTES de permits_guard)
create or replace function public.permits_pin() returns trigger
language plpgsql security definer set search_path = public as $$
declare obl boolean; tiene boolean; n int;
begin
  if auth.uid() is null and current_user in ('postgres','supabase_admin') then new.sign_token := null; return new; end if;
  if tg_op = 'UPDATE' and new.sign_id is not null then
    select exists (select 1 from public.firmante_pins where firmante_id = new.sign_id) into tiene;
    select coalesce((valor->>'obligatorio')::boolean, false) into obl from public.ajustes where id = 'pin';
    if tiene or coalesce(obl, false) then
      update public.firma_tokens set used = true
        where id = new.sign_token and firmante_id = new.sign_id and permit_id = new.id
          and not used and expires_at > now() and user_id is not distinct from auth.uid();
      get diagnostics n = row_count;
      if n <> 1 then raise exception 'Firma no autorizada: falta verificar el PIN del firmante (o ha caducado)'; end if;
    end if;
  end if;
  new.sign_token := null;
  return new;
end $$;
drop trigger if exists aaa_permits_pin on public.permits;
create trigger aaa_permits_pin before insert or update on public.permits
  for each row execute function public.permits_pin();

-- 5) Permisos: solo usuarios con sesión
revoke all on function public.firmante_set_pin(uuid, text), public.firmante_desbloquear(uuid),
  public.verificar_pin(uuid, uuid, text), public.permits_pin() from public, anon;
grant execute on function public.firmante_set_pin(uuid, text), public.firmante_desbloquear(uuid),
  public.verificar_pin(uuid, uuid, text) to authenticated;

-- Comprobación: select tgname from pg_trigger where tgrelid='public.permits'::regclass and not tgisinternal order by 1;
-- debe salir aaa_permits_pin primero (antes de trg_permits_guard).
