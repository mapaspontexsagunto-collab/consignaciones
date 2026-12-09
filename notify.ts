// =====================================================================
// AVISOS de consignaciones por CORREO y TEAMS (Supabase Edge Function)  ·  v2
// Un solo destino: un flujo de Power Automate ("Cuando se recibe una solicitud
// HTTP") que envia el correo con Outlook y publica en el canal de Teams.
// NOTA: no he podido probar esta funcion contra tu Supabase ni tu Microsoft;
// prueba con una solicitud real antes de fiarte de ella.
//
// Pasos en Supabase (todo desde la web, sin instalar nada):
//  1) Edge Functions > Deploy a new function > "Via Editor" > nombre: notify
//     Pega este archivo entero y despliega. Desactiva "Verify JWT" (la
//     seguridad la da WEBHOOK_SECRET).
//  2) Edge Functions > Secrets (o Project Settings > Edge Functions), crea:
//       WEBHOOK_SECRET      una clave larga inventada por ti
//       FLOW_URL            la URL HTTP POST del flujo de Power Automate
//       APP_URL_GESTION     https://mapaspontexsagunto-collab.github.io/consignaciones/gestion.html
//       APP_URL_TECNICOS    https://mapaspontexsagunto-collab.github.io/consignaciones/tecnicos.html
//  3) Database > Webhooks > Create a new hook:
//       tabla: permits | eventos: Insert y Update | tipo: Supabase Edge Functions
//       funcion: notify | cabecera HTTP: x-webhook-secret = la clave del paso 2
//
// Lo que recibe el flujo de Power Automate (JSON):
//   { to: "a@x.com; b@x.com", subject, text, link, status, code, machine }
//   "to" puede venir vacio (solo se publica en Teams).
//
// Quien recibe correo:
//   solicitada / por_validar / entradas y salidas -> el autorizador designado;
//        si no hay, todos los responsables y administradores activos
//   autorizada / rechazada / cerrada / no validada -> la cuenta de tecnicos
// Teams: recibe todos los avisos (registro comun).
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const MGR_ROLES = ['responsable', 'admin'];
const CARGO: Record<string, string> = { resp_electrico: 'responsable eléctrico', resp_mecanico: 'responsable mecánico', jefe_produccion: 'jefe de Producción', encargado_turno: 'encargado de turno' };

Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET')) {
    return new Response('forbidden', { status: 403 });
  }
  const payload = await req.json();
  const p = payload.record, old = payload.old_record;
  if (!p) return new Response('skip');
  const statusChanged = payload.type === 'INSERT' || old?.status !== p.status;
  const noteChanged = payload.type === 'UPDATE' && p.status === 'consignada' && old?.status === 'consignada' && p.last_note && old?.last_note !== p.last_note;
  if (!statusChanged && !noteChanged) return new Response('skip');

  const code = p.code || ('C-' + String(p.seq || '').padStart(5, '0'));
  const m = p.machine_name || 'máquina';
  let toManagers = false, toTecnicos = false, subject = '', body = '';

  if (noteChanged) {
    toManagers = true;
    subject = `Consignación ${code} — ${m}`;
    body = p.last_note;
  } else switch (p.status) {
    case 'solicitada':
      toManagers = true;
      subject = `Solicitud de consignación ${code} — ${m}`;
      body = `${p.requested_name} solicita consignar ${m}.\nTrabajo: ${p.description || '-'}`;
      break;
    case 'autorizada':
      toTecnicos = true;
      subject = `Consignación autorizada ${code} — ${m}`;
      body = `${p.auth_name || 'Un responsable'}${p.auth_cargo ? ' (' + (CARGO[p.auth_cargo] || p.auth_cargo) + ')' : ''} ha autorizado la consignación. Ya se puede consignar.`;
      break;
    case 'consignada':
      if (old?.status === 'por_validar') {
        toTecnicos = true; toManagers = true;
        subject = `Desconsignación NO validada ${code} — ${m}`;
        body = `Motivo: ${p.reject_reason || '-'}`;
      } else {
        subject = `Máquina consignada ${code} — ${m}`;
        body = `${m} está consignada.`;
      }
      break;
    case 'por_validar':
      toManagers = true;
      subject = `Desconsignación por VALIDAR ${code} — ${m}`;
      body = `${p.requested_name} ha terminado la desconsignación. Revisa la foto y valida.`;
      break;
    case 'rechazada':
      toTecnicos = true;
      subject = `Solicitud rechazada ${code} — ${m}`;
      body = `Motivo: ${p.reject_reason || '-'}`;
      break;
    case 'cerrada':
      toTecnicos = true;
      subject = `Permiso cerrado ${code} — ${m}`;
      body = `Validado por ${p.closed_name || '-'}. La máquina queda liberada.`;
      break;
    default:
      return new Response('skip');
  }

  const link = (Deno.env.get(toManagers ? 'APP_URL_GESTION' : 'APP_URL_TECNICOS') || '') + '#/p/' + p.id;
  const flow = Deno.env.get('FLOW_URL');
  if (!flow) return new Response('sin FLOW_URL', { status: 500 });

  const emails = new Set<string>();
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    if (toManagers) {
      let q = sb.from('profiles').select('email').eq('active', true);
      q = p.authorizer_id ? q.eq('id', p.authorizer_id) : q.in('role', MGR_ROLES);
      const { data } = await q;
      (data || []).forEach((x: any) => x.email && emails.add(x.email));
    }
    if (toTecnicos) {
      const { data } = await sb.from('profiles').select('email').eq('role', 'tecnico').eq('active', true);
      (data || []).forEach((x: any) => x.email && emails.add(x.email));
    }
  } catch (_e) { /* si falla la busqueda de correos, al menos se publica en Teams */ }

  const text = `${body}\n\nAbrir: ${link}`;
  const r = await fetch(flow, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: [...emails].join('; '), subject, text, link, status: p.status, code, machine: m }),
  });
  return new Response(r.ok ? 'ok' : 'flow ' + r.status, { status: r.ok ? 200 : 502 });
});
