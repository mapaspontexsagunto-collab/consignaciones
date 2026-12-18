-- =====================================================================
-- MAQUINAS QUE FALTABAN (5): en la app de tu companero son grupos sin
-- hijos que cuentan como maquina (Lugano, Frota, Troquel). Con ellas
-- salen 86 maquinas, como en su aplicacion.
-- Ejecutar en Supabase > SQL Editor. Repetible.
-- =====================================================================
insert into machines (code, name, area, ord) values
  ('S3223', 'RESMADORA LUGANO', 'LUGANO', 84),
  ('S3225', 'FROTA-FROTA', 'FROTA', 86),
  ('S3226', 'TUNEL RETRACTILADO', 'FROTA', 87),
  ('S3227', 'TROQUEL AUTOMÁTICO CON', 'TROQUEL', 89),
  ('SN', 'CORTADORA DE PLACAS', 'TROQUEL', 90)
on conflict (code) where code is not null
do update set name = excluded.name, area = excluded.area, ord = excluded.ord;

select count(*) as total_maquinas from machines where ord is not null;   -- debe salir 86
select code, name, area from machines where code in ('S3223', 'S3225', 'S3226', 'S3227', 'SN') order by ord;
