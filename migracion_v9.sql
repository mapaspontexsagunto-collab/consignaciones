-- v9: firmas obligatorias del operario (solo partes nuevos con req_sig)
alter table permits add column if not exists req_sig text;
alter table permits add column if not exists unlock_sig text;

create or replace function public.permits_sigs() returns trigger
language plpgsql security definer set search_path = public as $$
declare x jsonb; o jsonb;
begin
  if auth.uid() is null and current_user in ('postgres','supabase_admin') then return new; end if;
  if tg_op = 'INSERT' then
    if coalesce(new.req_sig,'') not like 'firmas/%' then
      raise exception 'Falta la firma de quien solicita el parte';
    end if;
    new.unlock_sig := null;
    return new;
  end if;
  new.req_sig := old.req_sig;
  if old.req_sig is null then new.unlock_sig := old.unlock_sig; return new; end if; -- parte antiguo
  if new.unlock_sig is distinct from old.unlock_sig
     and not (old.status = 'consignada' and new.status = 'por_validar') then
    new.unlock_sig := old.unlock_sig;
  end if;
  if old.status = 'consignada' and new.status = 'por_validar'
     and jsonb_array_length(coalesce(new.shifts,'[]'::jsonb)) = 0
     and coalesce(new.unlock_sig,'') not like 'firmas/%' then
    raise exception 'Falta la firma del operario al cerrar el parte';
  end if;
  if new.status = 'consignada' then
    for x in select * from jsonb_array_elements(new.participants) loop
      if coalesce(x->>'in_sig','') not like 'firmas/%' then
        raise exception 'Falta la firma de % al colocar su candado', x->>'name';
      end if;
    end loop;
  end if;
  for x in select * from jsonb_array_elements(new.participants) loop
    if x->>'left_at' is not null then
      select e into o from jsonb_array_elements(coalesce(old.participants,'[]'::jsonb)) e where e->>'id' = x->>'id' limit 1;
      if (o is null or o->>'left_at' is null) and coalesce(x->>'out_sig','') not like 'firmas/%' then
        raise exception 'Falta la firma de % al retirar su candado', x->>'name';
      end if;
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists zz_permits_sigs on permits;
create trigger zz_permits_sigs before insert or update on permits
  for each row execute function public.permits_sigs();
