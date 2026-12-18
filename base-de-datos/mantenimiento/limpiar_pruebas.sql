-- =====================================================================
-- LIMPIAR DATOS DE PRUEBA (ejecutar UNA vez, en Supabase > SQL Editor)
--  · Borra las maquinas que NO vienen del listado de planta (las 81
--    importadas son las unicas con "ord" asignado)
--  · Borra TODOS los permisos (partes) y sus fotos, eventos y contadores
--  · Reinicia la numeracion: el siguiente parte sera C-00001/AA
-- NO toca: las 81 maquinas importadas ni sus fichas, usuarios, firmantes,
--          personas ni invitaciones.
-- Todo va en un solo bloque: si falla la comprobacion, no se borra nada.
-- Las fotos de los partes en el almacen (bucket "fotos") se pueden vaciar
-- aparte desde Storage > fotos si quieres liberar espacio.
-- =====================================================================
alter table machines add column if not exists ord int;   -- (la crea tambien importar_maquinas.sql)

do $$
declare n_plant int; n_test int; n_permits int;
begin
  select count(*) into n_plant from machines where ord is not null;
  if n_plant < 81 then
    raise exception 'Solo hay % maquinas del listado de planta (se esperan 81): ejecuta primero importar_maquinas.sql', n_plant;
  end if;
  select count(*) into n_test from machines where ord is null;
  select count(*) into n_permits from permits;

  -- reglas de negocio e historico inalterable desactivados solo durante la limpieza
  alter table permits        disable trigger user;
  alter table permit_photos  disable trigger user;
  alter table permit_events  disable trigger user;

  delete from permit_photos;
  delete from permit_events;
  delete from permits;
  delete from contadores;
  delete from machines where ord is null;      -- y su ficha, zonas, equipos y puntos antiguos (cascada)

  alter table permits        enable trigger user;
  alter table permit_photos  enable trigger user;
  alter table permit_events  enable trigger user;

  raise notice 'Borradas % maquinas de prueba y % partes. Quedan % maquinas de planta.', n_test, n_permits, n_plant;
end $$;

-- Resultado
select (select count(*) from machines) as maquinas,
       (select count(*) from permits)  as partes,
       (select count(*) from machines where ord is not null) as maquinas_de_planta;
