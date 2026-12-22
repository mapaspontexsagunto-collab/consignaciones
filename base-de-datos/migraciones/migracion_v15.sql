-- =====================================================================
-- LockLoto · migración v15 · Corrige el bloqueo del PIN (v14)
-- EJECUTAR SOLO en el proyecto Supabase de LockLoto (oblslokypnbltqkftcra),
-- después de v14. Es idempotente.
--  · El bloqueo por usuario seguía funcionando solo hasta el primer bloqueo.
--  · El contador global ahora caduca a la hora (5 bloqueos en 1 h -> 60 min).
--  · Cambiar el PIN limpia los bloqueos.
-- =====================================================================
alter table public.firmantes add column if not exists fallos_ts timestamptz;

create or replace function public.verificar_pin(p_firmante uuid, p_permit uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare f public.firmantes%rowtype; u public.firmante_fallos%rowtype; h text; tk uuid; obl boolean; me uuid := auth.uid();
begin
  if not public.is_active() then return jsonb_build_object('ok', false, 'error', 'Usuario no activo'); end if;
  -- serializa los intentos de un mismo firmante (evita saltarse el bloqueo con peticiones paralelas)
  select * into f from public.firmantes where id = p_firmante and active for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Firmante no válido'); end if;
  if not exists (select 1 from public.permits where id = p_permit and status in ('solicitada','autorizada','consignada','por_validar')) then
    return jsonb_build_object('ok', false, 'error', 'El parte no existe o ya está cerrado');
  end if;
  select coalesce((valor->>'obligatorio')::boolean, false) into obl from public.ajustes where id = 'pin';
  select pin_hash into h from public.firmante_pins where firmante_id = p_firmante;
  if h is null then
    if coalesce(obl, false) then return jsonb_build_object('ok', false, 'error', f.full_name || ' aún no tiene PIN. Pide al administrador que se lo asigne.'); end if;
    return jsonb_build_object('ok', true, 'token', null);   -- periodo de transición
  end if;
  if f.bloqueado_hasta is not null and f.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'bloqueado', true, 'error', 'El firmante ' || f.full_name || ' está bloqueado temporalmente por demasiados intentos fallidos. Pide al administrador que lo desbloquee.');
  end if;
  select * into u from public.firmante_fallos where firmante_id = p_firmante and user_id = me;
  if found and u.bloqueado_hasta is not null and u.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'bloqueado', true, 'error', 'Demasiados intentos fallidos. Prueba de nuevo en unos minutos.');
  end if;
  if crypt(coalesce(p_pin, ''), h) <> h then
    -- si el bloqueo anterior ya caducó, se empieza de cero
    insert into public.firmante_fallos (firmante_id, user_id, fallos) values (p_firmante, me, 1)
      on conflict (firmante_id, user_id) do update set
        fallos = case when firmante_fallos.bloqueado_hasta is not null and firmante_fallos.bloqueado_hasta <= now() then 1 else firmante_fallos.fallos + 1 end,
        bloqueado_hasta = case when firmante_fallos.bloqueado_hasta <= now() then null else firmante_fallos.bloqueado_hasta end
      returning * into u;
    if u.fallos >= 5 then
      update public.firmante_fallos set fallos = 0, bloqueado_hasta = now() + interval '15 minutes' where firmante_id = p_firmante and user_id = me;
      -- contador global: bloqueos de usuario en la última hora; a 5 se bloquea al firmante 60 min
      update public.firmantes set
        fallos = case when fallos_ts is null or fallos_ts < now() - interval '1 hour' then 1 else fallos + 1 end,
        fallos_ts = case when fallos_ts is null or fallos_ts < now() - interval '1 hour' then now() else fallos_ts end
        where id = p_firmante returning fallos into f.fallos;
      if f.fallos >= 5 then
        update public.firmantes set fallos = 0, fallos_ts = null, bloqueado_hasta = now() + interval '60 minutes' where id = p_firmante;
        return jsonb_build_object('ok', false, 'bloqueado', true, 'error', 'PIN incorrecto. Firmante bloqueado 60 minutos por demasiados intentos.');
      end if;
      return jsonb_build_object('ok', false, 'bloqueado', true, 'error', 'PIN incorrecto. Bloqueado 15 minutos.');
    end if;
    return jsonb_build_object('ok', false, 'error', 'PIN incorrecto. Te quedan ' || (5 - u.fallos) || ' intento(s).');
  end if;
  delete from public.firmante_fallos where firmante_id = p_firmante and user_id = me;
  delete from public.firma_tokens where expires_at < now() - interval '1 day';
  insert into public.firma_tokens (firmante_id, permit_id, expires_at)
    values (p_firmante, p_permit, now() + interval '2 minutes') returning id into tk;
  return jsonb_build_object('ok', true, 'token', tk);
end $$;

create or replace function public.firmante_desbloquear(p_firmante uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_active() and public.my_role() = 'admin') then raise exception 'Solo el administrador'; end if;
  update public.firmantes set fallos = 0, fallos_ts = null, bloqueado_hasta = null where id = p_firmante;
  delete from public.firmante_fallos where firmante_id = p_firmante;
end $$;

create or replace function public.firmante_set_pin(p_firmante uuid, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not (public.is_active() and public.my_role() = 'admin') then raise exception 'Solo el administrador puede asignar PIN'; end if;
  if p_pin !~ '^[0-9]{6}$' then raise exception 'El PIN debe tener 6 dígitos'; end if;
  if not exists (select 1 from public.firmantes where id = p_firmante) then raise exception 'Firmante no encontrado'; end if;
  insert into public.firmante_pins (firmante_id, pin_hash) values (p_firmante, crypt(p_pin, gen_salt('bf', 10)))
    on conflict (firmante_id) do update set pin_hash = excluded.pin_hash, updated_at = now();
  update public.firmantes set con_pin = true, fallos = 0, fallos_ts = null, bloqueado_hasta = null where id = p_firmante;
  delete from public.firmante_fallos where firmante_id = p_firmante;
end $$;

revoke all on function public.verificar_pin(uuid, uuid, text), public.firmante_desbloquear(uuid), public.firmante_set_pin(uuid, text) from public, anon;
grant execute on function public.verificar_pin(uuid, uuid, text), public.firmante_desbloquear(uuid), public.firmante_set_pin(uuid, text) to authenticated;

-- las funciones que se creen en el futuro no serán ejecutables por PUBLIC
alter default privileges in schema public revoke execute on functions from public;
