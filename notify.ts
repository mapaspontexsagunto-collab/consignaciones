// =====================================================================
// AVISOS de consignaciones por EMAIL y/o TEAMS (Supabase Edge Function)
// NOTA: no he podido probar esta funcion contra tu Supabase; pruebala
// con una solicitud real antes de fiarte de ella.
//
// Pasos (unos 15 min):
//  1) Instala la CLI de Supabase y, en una carpeta de proyecto:
//       supabase functions new notify
//     Sustituye supabase/functions/notify/index.ts por este archivo.
//  2) Define los secretos:
//       supabase secrets set WEBHOOK_SECRET=una-clave-larga-cualquiera
//       supabase secrets set APP_URL_GESTION=https://TU-USUARIO.github.io/TU-REPO/gestion.html
//       supabase secrets set APP_URL_TECNICOS=https://TU-USUARIO.github.io/TU-REPO/tecnicos.html
//       # EMAIL (opcional, con Resend.com):
//       supabase secrets set RESEND_API_KEY=re_xxx MAIL_FROM="Consignaciones <avisos@tudominio.com>"
//       # TEAMS (opcional): URL de un flujo de Power Automate "Cuando se recibe
//       # una solicitud HTTP" que publique el campo "text" en un canal/chat:
//       supabase secrets set TEAMS_WEBHOOK_URL=https://...
//  3) Despliega sin verificar JWT (la seguridad la da WEBHOOK_SECRET):
//       supabase functions deploy notify --no-verify-jwt
//  4) Supabase > Database > Webhooks > Create:
//       tabla: permits | eventos: Insert y Update | tipo: HTTP Request (POST)
//       URL: https://TU-PROYECTO.supabase.co/functions/v1/notify
//       cabecera HTTP: x-webhook-secret = (la misma clave del paso 2)
//
// Quien recibe aviso:
//   solicitada                     -> responsable designado
//   por_validar                    -> responsable designado (validar)
//   consignada + nuevo last_note   -> responsable designado (personas que entran/salen)
//   autorizada                     -> cuenta compartida de tecnicos (+ Teams)
//   rechazada / cerrada            -> cuenta compartida de tecnicos (+ Teams)
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const code = (p: any) => 'C-' + String(p.seq).padStart(4, '0');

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

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const toManager = ['solicitada', 'por_validar'].includes(p.status) || noteChanged;
  const link = (Deno.env.get(toManager ? 'APP_URL_GESTION' : 'APP_URL_TECNICOS') || '') + '#/p/' + p.id;

  let toIds: string[] = [], toTecnicos = false, subject = '', body = '';
  if (noteChanged) {
    toIds = [p.authorizer_id];
    subject = `Consignación ${code(p)} — ${p.machine_name}`;
    body = p.last_note;
  } else switch (p.status) {
    case 'solicitada':
      toIds = [p.authorizer_id];
      subject = `Solicitud de consignación ${code(p)} — ${p.machine_name}`;
      body = `${p.requested_name} solicita consignar ${p.machine_name}.\nTrabajo: ${p.description}`;
      break;
    case 'autorizada':
      toTecnicos = true;
      subject = `Consignación autorizada ${code(p)} — ${p.machine_name}`;
      body = `${p.auth_name} ha autorizado la consignación. Ya se puede consignar.`;
      break;
    case 'por_validar':
      toIds = [p.authorizer_id];
      subject = `Desconsignación por VALIDAR ${code(p)} — ${p.machine_name}`;
      body = `${p.requested_name} ha terminado la desconsignación. Revisa la foto y valida.`;
      break;
    case 'consignada':
      if (old?.status === 'por_validar') {
        toTecnicos = true;
        subject = `Desconsignación NO validada ${code(p)} — ${p.machine_name}`;
        body = `Motivo: ${p.reject_reason || '-'}`;
      } else return new Response('skip');
      break;
    case 'rechazada':
      toTecnicos = true;
      subject = `Solicitud rechazada ${code(p)} — ${p.machine_name}`;
      body = `Motivo: ${p.reject_reason || '-'}`;
      break;
    case 'cerrada':
      toTecnicos = true;
      subject = `Permiso cerrado ${code(p)} — ${p.machine_name}`;
      body = `Validado por ${p.closed_name}. La máquina queda liberada.`;
      break;
    default:
      return new Response('skip');
  }
  body += `\n\nAbrir: ${link}`;

  if (toTecnicos) {
    const { data: t } = await sb.from('profiles').select('id').eq('role', 'tecnico').eq('active', true);
    toIds = (t || []).map((x: any) => x.id);
  }
  const { data: people } = await sb.from('profiles').select('email').in('id', [...new Set(toIds.filter(Boolean))]);
  const emails = (people || []).map((x: any) => x.email).filter(Boolean);

  const jobs: Promise<unknown>[] = [];
  const key = Deno.env.get('RESEND_API_KEY');
  if (key && emails.length) {
    jobs.push(fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: Deno.env.get('MAIL_FROM'), to: emails, subject, text: body }),
    }));
  }
  const teams = Deno.env.get('TEAMS_WEBHOOK_URL');
  if (teams) {
    jobs.push(fetch(teams, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `${subject}\n\n${body}` }),
    }));
  }
  await Promise.allSettled(jobs);
  return new Response('ok');
});
