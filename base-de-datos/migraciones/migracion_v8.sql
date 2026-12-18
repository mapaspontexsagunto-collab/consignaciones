-- =====================================================================
-- MIGRACION v8: biblioteca de textos para la ficha de consignacion
-- Ejecutar UNA vez en Supabase > SQL Editor. Es seguro repetirla.
--  · Textos desplegables en las casillas de la ficha (se parte de los de Imanpack)
--  · Leen y crean textos: administradores y responsables. Editan/borran: administradores.
-- =====================================================================
create table if not exists public.textos_ficha(
  id uuid primary key default gen_random_uuid(),
  campo text not null, energia text not null default '', texto text not null,
  usos int not null default 0,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create unique index if not exists textos_ficha_uq on public.textos_ficha(campo, energia, lower(texto));
alter table public.textos_ficha enable row level security;
drop policy if exists tf_sel on public.textos_ficha;
drop policy if exists tf_ins on public.textos_ficha;
drop policy if exists tf_upd on public.textos_ficha;
drop policy if exists tf_del on public.textos_ficha;
create policy tf_sel on public.textos_ficha for select to authenticated using (public.is_active() and public.my_role() in ('admin','responsable'));
create policy tf_ins on public.textos_ficha for insert to authenticated with check (public.is_active() and public.my_role() in ('admin','responsable'));
create policy tf_upd on public.textos_ficha for update to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy tf_del on public.textos_ficha for delete to authenticated using (public.my_role() = 'admin');
grant select, insert, update, delete on public.textos_ficha to authenticated;

-- textos de partida (ficha de Imanpack)
insert into public.textos_ficha(campo, energia, texto) values
('avisar','','El jefe de sección de mantenimiento'),
('avisar','','Encargado de producción'),
('avisar','','Operarios de máquina'),
('riesgo','','Eléctrico: Contacto con partes vivas desnudas, cortocircuito, arco eléctrico, quemaduras, electrificación, electrocución, etc.'),
('riesgo','','Movimiento inesperado: Por accionamiento normal (eléctrico, neumático, etc.).'),
('riesgo','','Fuga de fluido: Aire comprimido.'),
('equipo','','Señalización de la zona de intervención: Señales, 2 candados y elementos de consignación'),
('equipo','','EPI: Protector de oídos, gafas y calzado de seguridad'),
('equipo','','Equipos de protección colectivos: Balizar siempre a zona'),
('evento','','Reparación / Sustitución de Componentes Eléctricos'),
('evento','','Mantenimiento / Reparación de Componentes neumáticos'),
('evento','','Mantenimiento Preventivo'),
('evento','','Reparaciones mecánicas'),
('excepcion','','Sin excepciones'),
('elem','electrica','Seccionador principal'),
('metodo','electrica','Cortar alimentación de la máquina. Posicionar en OFF el seccionador.'),
('bloq','electrica','Seccionador con candado de consignación'),
('verif','electrica','Comprobar que no están encendidos los indicadores de tensión. Utilizar detector de ausencia de tensión VAT.'),
('elem','neumatica','Válvulas principales de aire'),
('metodo','neumatica','Cerrar válvula Girandola 90º.'),
('bloq','neumatica','Cerrar la válvula y colocar candado de consignación.'),
('disipar','neumatica','Al hacer la consignación neumática la máquina se queda sin presión de aire.'),
('verif','neumatica','Verificar que la presión está en 0 bar.')
on conflict (campo, energia, lower(texto)) do nothing;
