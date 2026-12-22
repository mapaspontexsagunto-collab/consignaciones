// =====================================================================
// SIMPLIFICAR IMAGEN con IA (Supabase Edge Function)
// Recibe la foto de una máquina o de un cuadro y devuelve una imagen LIMPIA y
// REALISTA: el mismo equipo sobre fondo blanco, sin entorno, ordenado, de frente.
// Solo la pueden usar los ADMINISTRADORES. La clave de OpenAI vive aquí (secreto),
// nunca en la página.
//
// Pasos (todo desde la web de Supabase, sin instalar nada):
//  1) Ejecuta base-de-datos/migraciones/migracion_v10.sql en el SQL Editor.
//  2) Edge Functions > Deploy a new function > "Via Editor" > nombre: simplificar-imagen
//     Pega este archivo entero y despliega.
//     Desactiva "Verify JWT": la función comprueba ella misma la sesión y el rol.
//  3) Edge Functions > Secrets: crea
//       OPENAI_API_KEY      tu clave de OpenAI (la escribes SOLO ahí)
//     y, si quieres cambiar los valores por defecto (opcionales):
//       IA_LIMITE_DIA       conversiones por usuario y día (30)
//       IA_LIMITE_GLOBAL    conversiones por día entre todos (100)
//       IA_MODELO           modelo de imágenes (gpt-image-1)
//       IA_CALIDAD          low | medium | high (medium)
//       IA_FIDELIDAD        low | high (low)
//       GEMINI_API_KEY      (alternativa a OpenAI) clave de Google AI Studio; con ella se usa Gemini
//       IA_PROVEEDOR        gemini | openai (por defecto gemini si existe GEMINI_API_KEY)
//       IA_MODELO_GEMINI    modelo de imagen de Gemini (gemini-2.5-flash-image)
//       IA_MODELO_GEMINI_VISION  modelo para detectar aparatos (gemini-2.5-flash)
//       IA_MODELO_VISION    modelo para «Detectar con IA» los aparatos del cuadro (gpt-4.1)
//  4) En la cuenta de OpenAI, el modelo de imágenes puede pedir "Verificar organización".
//
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY ya las pone Supabase.
// No he podido probar esta función contra tu Supabase ni tu OpenAI: prueba con una
// foto real antes de fiarte de ella. Revisa siempre el dibujo antes de usarlo.
// =====================================================================

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const PROMPT_DET =
  'This is a photo of an open electrical control cabinet. List EVERY individual device you can see ' +
  '(main isolator, circuit breakers, motor protectors, contactors, relays, PLC, drives/inverters, power supplies, ' +
  'terminal blocks, sockets, etc.). Group consecutive identical poles of one breaker as ONE device. ' +
  'Answer ONLY JSON: {"aparatos":[{"cod":"short label printed on it or empty","nombre":"what it is, in Spanish","tipo":"seccionador|proteccion|maniobra|control|fuente|accionamiento|bornas","b":[x1,y1,x2,y2]}]} ' +
  'where b is the bounding box in coordinates from 0 to 1000 relative to the image width and height (x right, y down). ' +
  'Do not invent devices that are not visible.';

const BASE =
  'Turn this real industrial photograph into a professional, high-resolution studio product photo, like a manufacturer catalogue image. ' +
  'Cut the subject out and place it on a pure white seamless background: remove the floor, floor markings, walls, ceiling, ' +
  'other machines, people, trolleys, boxes and anything that is not part of the subject. ' +
  'FRAME IT TIGHT: the subject must fill about 90% of the image width, centred, with only a thin even white margin; do not leave large empty white areas. ' +
  'Show it straight-on (correct the perspective and lens distortion), evenly lit with soft diffuse studio light, ' +
  'crisp and sharp, clean brushed-metal and painted surfaces, vivid but natural colours, tidy and well kept. ' +
  'Add only a very soft, subtle contact shadow and faint reflection directly under the machine so it does not float. ' +
  'Render fine details sharply and legibly: control panels, buttons, selector switches, emergency stops, indicator lights, ' +
  'nameplates, brand logos and yellow warning triangles exactly as in the photo, plus hinges, handles, vents, guards, rails, pipes and hoses. ' +
  'It is a safety document, so be FAITHFUL: keep every real component, door, panel, hose and cable exactly where it is, with its real ' +
  'shape, proportions, colour and labels. Do NOT invent, add, remove, merge or rearrange any device, and do not add text or logos that are not in the photo.';

const POR_TIPO: Record<string, string> = {
  frontal: ' The subject is the whole machine seen from the front.',
  trasera: ' The subject is the whole machine seen from the back.',
  lateral: ' The subject is the whole machine seen from the side.',
  'cuadro-cerrado': ' The subject is a closed electrical control cabinet (door closed) with its handles, selector switches and labels.',
  'cuadro-abierto':
    ' The subject is an electrical control cabinet with the door open, seen from the front: show the enclosure ' +
    'frame and the interior with all breakers, contactors, PLC, drives, power supplies, terminal blocks and ' +
    'cable ducts in their exact positions. Keep wire colours and routing recognisable but neat.',
};

function ratioGemini(w: number, h: number): string {
  if (!w || !h) return '16:9';
  const r = w / h;
  return r > 1.9 ? '21:9' : r > 1.55 ? '16:9' : r > 1.25 ? '3:2' : r > 1.05 ? '4:3' : r > 0.95 ? '1:1' : r > 0.78 ? '3:4' : r > 0.6 ? '2:3' : '9:16';
}

function tamano(w: number, h: number): string {
  if (!w || !h) return 'auto';
  const r = w / h;
  return r > 1.15 ? '1536x1024' : r < 0.87 ? '1024x1536' : '1024x1024';
}

// dimensiones de un PNG/JPEG leyendo la cabecera (sin librerías)
function dims(b: Uint8Array): [number, number] {
  if (b[0] === 0x89 && b[1] === 0x50) {
    const v = new DataView(b.buffer, b.byteOffset);
    return [v.getUint32(16), v.getUint32(20)];
  }
  let i = 2;
  while (i < b.length - 9) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return [(b[i + 7] << 8) | b[i + 8], (b[i + 5] << 8) | b[i + 6]];
    }
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return [0, 0];
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { ...CORS, 'Access-Control-Allow-Headers': req.headers.get('access-control-request-headers') || CORS['Access-Control-Allow-Headers'], 'Access-Control-Max-Age': '86400' } });
  console.log('IA petición', req.method, req.headers.get('content-length'));
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  let devolver = async () => {};   // devuelve la conversión reservada si la IA no llegó a dar resultado
  try {
    const URL_ = Deno.env.get('SUPABASE_URL')!, SRV = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const ANON = Deno.env.get('SUPABASE_ANON_KEY') || SRV, KEY = Deno.env.get('OPENAI_API_KEY');
    const GKEY = Deno.env.get('GEMINI_API_KEY');
    const PROV = (Deno.env.get('IA_PROVEEDOR') || (GKEY ? 'gemini' : 'openai')).toLowerCase();   // gemini | openai
    if (PROV === 'gemini' && !GKEY) return json({ error: 'Falta configurar GEMINI_API_KEY en Supabase (Edge Functions > Secrets).' }, 500);
    if (PROV !== 'gemini' && !KEY) return json({ error: 'Falta configurar OPENAI_API_KEY en Supabase (Edge Functions > Secrets).' }, 500);

    // 1) sesión
    const tk = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!tk) return json({ error: 'Inicia sesión.' }, 401);
    const ur = await fetch(URL_ + '/auth/v1/user', { headers: { Authorization: 'Bearer ' + tk, apikey: ANON } });
    if (!ur.ok) return json({ error: 'Sesión no válida. Vuelve a entrar.' }, 401);
    const uid = (await ur.json()).id as string;

    // 2) rol: solo administradores activos
    const sh: Record<string, string> = SRV.startsWith('eyJ') ? { apikey: SRV, Authorization: 'Bearer ' + SRV } : { apikey: SRV };   // claves nuevas (sb_secret_…): solo apikey
    const pr = await fetch(`${URL_}/rest/v1/profiles?id=eq.${uid}&select=role,active`, { headers: { apikey: ANON, Authorization: 'Bearer ' + tk } });   // con la sesión del propio usuario (puede leer su perfil)
    if (!pr.ok) return json({ error: 'No se pudo leer tu perfil (' + pr.status + ').' }, 500);
    const prof = (await pr.json())[0];
    if (!prof || !prof.active || prof.role !== 'admin') return json({ error: 'Solo los administradores pueden usar la IA de imágenes.' }, 403);

    // 3) límites diarios
    const lu = Number(Deno.env.get('IA_LIMITE_DIA') || 30), lg = Number(Deno.env.get('IA_LIMITE_GLOBAL') || 100);
    const hoy = new Date(); hoy.setUTCHours(0, 0, 0, 0);
    const cuenta = async (extra: string) => {
      const r = await fetch(`${URL_}/rest/v1/ia_uso?select=id&created_at=gte.${hoy.toISOString()}${extra}`,
        { headers: { ...sh, Prefer: 'count=exact', Range: '0-0' } });
      if (!r.ok) throw new Error('contador ia_uso ' + r.status);   // falla cerrado: sin contador no hay IA
      const n = Number((r.headers.get('content-range') || '').split('/')[1]);
      if (!Number.isFinite(n)) throw new Error('contador ia_uso inválido');
      return n;
    };
    if ((await cuenta('&user_id=eq.' + uid)) >= lu) return json({ error: `Has llegado al límite de ${lu} conversiones de hoy.` }, 429);
    if ((await cuenta('')) >= lg) return json({ error: `Se ha llegado al límite diario de ${lg} conversiones.` }, 429);

    // 4) entrada
    if (Number(req.headers.get('content-length') || 0) > 9 * 1024 * 1024) return json({ error: 'La imagen es demasiado grande (máx. 8 MB).' }, 413);
    const fd = await req.formData();
    const img = fd.get('image'), kind = String(fd.get('kind') || '');
    if (!(img instanceof File) || (!POR_TIPO[kind] && kind !== 'detectar')) return json({ error: 'Faltan la imagen o el tipo.' }, 400);
    if (img.size > 8 * 1024 * 1024) return json({ error: 'La imagen es demasiado grande (máx. 8 MB).' }, 413);
    const bytes = new Uint8Array(await img.arrayBuffer()), [w, h] = dims(bytes);
    if (!((bytes[0] === 0x89 && bytes[1] === 0x50) || (bytes[0] === 0xff && bytes[1] === 0xd8))) return json({ error: 'Formato no válido: usa PNG o JPEG.' }, 415);

    // 4b) reservar el uso ANTES de llamar a la IA (evita saltarse el límite con peticiones paralelas)
    const ins = await fetch(URL_ + '/rest/v1/ia_uso', { method: 'POST', headers: { ...sh, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ user_id: uid, kind }) });
    if (!ins.ok) throw new Error('no se pudo registrar el uso ' + ins.status);
    const usoId = ((await ins.json().catch(() => [])) as { id?: string }[])[0]?.id;
    devolver = async () => { if (usoId) await fetch(`${URL_}/rest/v1/ia_uso?id=eq.${usoId}`, { method: 'DELETE', headers: sh }).catch(() => {}); };
    const fail = async (body: unknown, status: number) => { await devolver(); return json(body, status); };
    if ((await cuenta('&user_id=eq.' + uid)) > lu) return await fail({ error: `Has llegado al límite de ${lu} conversiones de hoy.` }, 429);
    if ((await cuenta('')) > lg) return await fail({ error: `Se ha llegado al límite diario de ${lg} conversiones.` }, 429);

    // 5a) detectar los aparatos de un cuadro (visión): propone recuadros que el administrador revisa
    if (kind === 'detectar') {
      let bs = ''; for (let i = 0; i < bytes.length; i += 0x8000) bs += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const b64 = btoa(bs);
      if (PROV === 'gemini') {
        const gm = Deno.env.get('IA_MODELO_GEMINI_VISION') || 'gemini-2.5-flash';
        const gr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent`, {
          method: 'POST', headers: { 'x-goog-api-key': GKEY!, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120000),
          body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT_DET }, { inline_data: { mime_type: bytes[0] === 0x89 ? 'image/png' : 'image/jpeg', data: b64 } }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0 } }),
        });
        const gj = await gr.json().catch(() => ({}));
        if (!gr.ok) return await fail({ error: 'Gemini no pudo procesar la petición (' + gr.status + ').' }, 502);
        let ga: unknown[] = [];
        try { const t = (gj.candidates[0].content.parts || []).map((p: { text?: string }) => p.text || '').join(''); const o2 = JSON.parse(t); ga = Array.isArray(o2) ? o2 : (o2.aparatos || []); }
        catch (_) { return await fail({ error: 'La IA no devolvió un formato válido. Inténtalo otra vez.' }, 502); }
        return json({ aparatos: ga });
      }
      const rd = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: Deno.env.get('IA_MODELO_VISION') || 'gpt-4.1', response_format: { type: 'json_object' }, temperature: 0, max_tokens: 4000,
          messages: [{ role: 'user', content: [
            { type: 'text', text: PROMPT_DET },
            { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b64, detail: 'high' } },
          ] }],
        }),
      });
      const rr = await rd.json().catch(() => ({}));
      if (!rd.ok) return await fail({ error: 'OpenAI no pudo procesar la petición (' + rd.status + ').' }, 502);
      let ap: unknown[] = [];
      try { ap = JSON.parse(rr.choices[0].message.content).aparatos || []; } catch (_) { return await fail({ error: 'La IA no devolvió un formato válido. Inténtalo otra vez.' }, 502); }
      return json({ aparatos: ap });
    }

    // 5b) Gemini: imagen limpia
    if (PROV === 'gemini') {
      let bs2 = ''; for (let i = 0; i < bytes.length; i += 0x8000) bs2 += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const gm = Deno.env.get('IA_MODELO_GEMINI') || 'gemini-2.5-flash-image';
      const gr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent`, {
        method: 'POST', headers: { 'x-goog-api-key': GKEY!, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120000),
        body: JSON.stringify({ contents: [{ parts: [{ text: BASE + POR_TIPO[kind] }, { inline_data: { mime_type: bytes[0] === 0x89 ? 'image/png' : 'image/jpeg', data: btoa(bs2) } }] }],
          generationConfig: { responseModalities: ['IMAGE', 'TEXT'], imageConfig: { aspectRatio: ratioGemini(w, h) } } }),
      });
      const gj = await gr.json().catch(() => ({}));
      if (!gr.ok) return await fail({ error: 'Gemini no pudo procesar la petición (' + gr.status + ').' }, 502);
      const parts: { inlineData?: { data: string; mimeType?: string }; inline_data?: { data: string; mime_type?: string }; text?: string }[] = (gj.candidates && gj.candidates[0] && gj.candidates[0].content && gj.candidates[0].content.parts) || [];
      const ip = parts.find((p) => p.inlineData || p.inline_data);
      const idata = ip && ((ip.inlineData && ip.inlineData.data) || (ip.inline_data && ip.inline_data.data));
      if (!idata) return await fail({ error: 'Gemini no devolvió ninguna imagen' + (parts.find((p) => p.text) ? ': ' + String(parts.find((p) => p.text)!.text).slice(0, 200) : '.') }, 502);
      return json({ b64: idata, tipo: (ip!.inlineData && ip!.inlineData.mimeType) || (ip!.inline_data && ip!.inline_data.mime_type) || 'image/png' });
    }

    // 5c) OpenAI: imagen limpia
    const o = new FormData();
    o.append('model', Deno.env.get('IA_MODELO') || 'gpt-image-1');
    o.append('image', new File([bytes], 'foto.' + (bytes[0] === 0x89 ? 'png' : 'jpg'), { type: bytes[0] === 0x89 ? 'image/png' : 'image/jpeg' }));
    o.append('prompt', BASE + POR_TIPO[kind]);
    o.append('size', tamano(w, h));
    o.append('quality', Deno.env.get('IA_CALIDAD') || 'medium');
    o.append('input_fidelity', Deno.env.get('IA_FIDELIDAD') || 'low');
    const r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: o, signal: AbortSignal.timeout(120000) });
    const res = await r.json().catch(() => ({}));
    if (!r.ok || !res.data || !res.data[0] || !res.data[0].b64_json) {
      const m = (res && res.error && res.error.message) || 'Error de OpenAI (' + r.status + ')';
      console.error('OpenAI', m); return await fail({ error: 'OpenAI no pudo procesar la petición (' + r.status + ').' }, 502);
    }

    // 6) el uso ya se apuntó en 4b
    return json({ b64: res.data[0].b64_json, tipo: 'image/png' });
  } catch (e) {
    await devolver();
    console.error('Error interno', e);
    return json({ error: 'Error interno. Inténtalo de nuevo o avisa al administrador.' }, 500);
  }
});
