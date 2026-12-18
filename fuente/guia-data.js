/* =====================================================================
   Capa de datos de la GUÍA sobre Supabase: tabla guia_docs (col, id, data)
   y bucket privado «fotos» (carpeta guia/). En modo local (demo) usa
   localStorage. Edita solo el administrador; los demás usuarios consultan.
   guiaDataMake({sb, uid, role, local, machines}) -> objeto tipo «claude»
   ===================================================================== */
function guiaDataMake(env) {
  const LOCAL = !!env.local;
  const hex32 = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : (Date.now().toString(16) + Math.random().toString(16).slice(2)).padEnd(32, '0').slice(0, 32));
  const sb = env.sb || null, uid = env.uid || null, role = env.role || 'tecnico';
  let lastErr = '';
  const mem = new Map(), signed = new Map();   // archivos en memoria (modo local) y URLs firmadas

  /* ---------- almacén de documentos ---------- */
  const LS = 'guia_local_v1', loc = () => JSON.parse(localStorage.getItem(LS) || '{}'), saveLoc = d => localStorage.setItem(LS, JSON.stringify(d));
  const kv = {
    async list(col) {
      if (LOCAL) return Object.entries(loc()[col] || {}).map(([id, data]) => ({id, data}));
      const {data, error} = await sb.from('guia_docs').select('id,data').eq('col', col).limit(2000);
      if (error) throw error; return data || [];
    },
    async get(col, id) {
      if (LOCAL) { const v = (loc()[col] || {})[id]; return v === undefined ? null : v; }
      const {data, error} = await sb.from('guia_docs').select('data').eq('col', col).eq('id', id).maybeSingle();
      if (error) throw error; return data ? data.data : null;
    },
    async set(col, id, data) {
      if (LOCAL) { const d = loc(); (d[col] = d[col] || {})[id] = JSON.parse(JSON.stringify(data)); return saveLoc(d); }
      const {error} = await sb.from('guia_docs').upsert({col, id, data, updated_by:uid, updated_at:new Date().toISOString()});
      if (error) throw error;
    },
    async del(col, id) {
      if (LOCAL) { const d = loc(); if (d[col]) delete d[col][id]; return saveLoc(d); }
      const {error} = await sb.from('guia_docs').delete().eq('col', col).eq('id', id); if (error) throw error;
    }
  };

  /* ---------- suscripciones (aviso local tras escribir + sondeo cada 20 s) ---------- */
  const subs = new Set();
  const snapOfDoc = (id, data) => ({id, exists:data !== null, data:() => data === null ? undefined : JSON.parse(JSON.stringify(data))});
  async function fire(s) {
    try {
      if (s.type === 'doc') { const d = await kv.get(s.col, s.id), h = JSON.stringify(d); if (s.h !== h || s.force) { s.h = h; s.force = false; s.cb(snapOfDoc(s.id, d)); } }
      else { const l = await kv.list(s.col), h = JSON.stringify(l); if (s.h !== h || s.force) { s.h = h; s.force = false; s.cb({docs:l.map(x => ({id:x.id, data:() => JSON.parse(JSON.stringify(x.data))}))}); } }
    } catch (e) { if (s.err) s.err(e); }
  }
  const touch = col => subs.forEach(s => { if (s.col === col) fire(s); });
  setInterval(() => { if (!document.hidden) subs.forEach(fire); }, 20000);

  const db = {
    collection(col) {
      return {limit() { return this; },
        async get() { const l = await kv.list(col); return {docs:l.map(x => ({id:x.id, data:() => x.data}))}; },
        onSnapshot(cb, err) { const s = {type:'col', col, cb, err, h:null}; subs.add(s); fire(s); return () => subs.delete(s); }};
    },
    doc(path) {
      const [col, ...r] = path.split('/'), id = r.join('/');
      return {
        async get() { return snapOfDoc(id, await kv.get(col, id)); },
        async set(data) { await kv.set(col, id, data); touch(col); },
        async update(patch) { const cur = await kv.get(col, id); if (cur === null) throw new Error('not-found'); await kv.set(col, id, {...cur, ...patch}); touch(col); },
        async delete() { await kv.del(col, id); touch(col); },
        onSnapshot(cb, err) { const s = {type:'doc', col, id, cb, err, h:null}; subs.add(s); fire(s); return () => subs.delete(s); }
      };
    }
  };

  /* ---------- archivos (imágenes y Excel originales) ---------- */
  const downscale = (file, max, q) => new Promise((ok, ko) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? ok(b) : ko(new Error('Imagen ilegible')), 'image/jpeg', q);
    };
    im.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Imagen ilegible')); }; im.src = url;
  });
  const assets = {
    async upload(file) {
      let blob = file; if (/^image\/(png|jpe?g|webp|bmp)/.test(file.type)) blob = await downscale(file, 2400, 0.85);
      const id = hex32();
      if (LOCAL) { mem.set(id, blob); return {id}; }
      const {error} = await sb.storage.from('fotos').upload('guia/' + id, blob, {contentType:blob.type || 'application/octet-stream'});
      if (error) throw new Error(error.message);
      return {id};
    }
  };
  const callFn = async (fd, ms) => {   // llama a la función de IA con fetch directo (errores claros y límite de espera)
    const {data:ses} = await sb.auth.getSession(); const tk = ses && ses.session && ses.session.access_token;
    if (!tk) throw new Error('Tu sesión ha caducado. Sal y vuelve a entrar.');
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms || 150000);
    let r; try { r = await fetch(sb.supabaseUrl + '/functions/v1/bright-endpoint', {method:'POST', headers:{Authorization:'Bearer ' + tk, apikey:sb.supabaseKey}, body:fd, signal:ctl.signal}); }
    catch (e) { throw new Error(e && e.name === 'AbortError' ? 'La IA tarda demasiado (más de ' + Math.round((ms || 150000) / 60000 * 10) / 10 + ' min). Prueba otra vez o con una foto más pequeña.' : 'No se pudo conectar con la función de IA (' + (e && e.message || 'red') + ').'); }
    finally { clearTimeout(tm); }
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    if (!r.ok) throw new Error('[' + r.status + '] ' + ((j && (j.error || j.message || j.msg)) || t.slice(0, 200) || 'error') + (r.status === 404 ? ' — función no encontrada en Supabase.' : r.status === 401 ? ' — desactiva «Verify JWT» o vuelve a entrar.' : ''));
    return j || {};
  };
  const ai = {   // limpia una foto con IA (función de Supabase 'simplificar-imagen'); solo administradores
    async convert(file, kind) {
      const blob = await downscale(file, 1280, 0.85);
      if (LOCAL) return {blob, demo:true};   // en la demo no hay IA: devuelve la misma foto para probar el flujo
      const fd = new FormData(); fd.append('image', new File([blob], 'foto.jpg', {type:'image/jpeg'})); fd.append('kind', kind);
      try { const pf = new FormData(); pf.append('kind', kind); await callFn(pf, 25000); }   // sondeo: comprueba sesión, rol y límites antes de subir la foto
      catch (e) { if (!/^\[400\]/.test(e.message)) throw new Error('Antes de enviar la foto: ' + e.message); }
      const data = await callFn(fd);
      if (!data || !data.b64) throw new Error((data && data.error) || 'La IA no devolvió ninguna imagen.');
      const bin = atob(data.b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return {blob:new Blob([u], {type:'image/png'})};
    }
  };
  ai.detect = async file => {   // propone los aparatos de un cuadro abierto: [{cod,nombre,tipo,b:[x1,y1,x2,y2]}] en 0..1000
    const blob = await downscale(file, 1600, 0.88);
    if (LOCAL) return {demo:true, aparatos:[{cod:'QM1', nombre:'Magnetotérmico general', tipo:'proteccion', b:[80, 90, 300, 330]}, {cod:'KM1', nombre:'Contactor', tipo:'maniobra', b:[400, 400, 620, 640]}]};
    const fd = new FormData(); fd.append('image', new File([blob], 'cuadro.jpg', {type:'image/jpeg'})); fd.append('kind', 'detectar');
    const data = await callFn(fd);
    if (!data || !Array.isArray(data.aparatos)) throw new Error((data && data.error) || 'La IA no devolvió aparatos.');
    return data;
  };
  const blobUrl = async id => {
    if (LOCAL) return mem.has(id) ? URL.createObjectURL(mem.get(id)) : null;
    const c = signed.get(id); if (c && Date.now() - c.t < 50 * 60e3) return c.u;
    const {data} = await sb.storage.from('fotos').createSignedUrl('guia/' + id, 3600);
    if (!data || !data.signedUrl) return null; signed.set(id, {u:data.signedUrl, t:Date.now()}); return data.signedUrl;
  };
  const fetchPath = async path => {
    if (LOCAL) throw new Error('local');
    const {data, error} = await sb.storage.from('fotos').download(path);
    if (error || !data) throw new Error('falta'); return new Uint8Array(await data.arrayBuffer());
  };
  const blobBytes = async id => {
    if (LOCAL) { const b = mem.get(id); if (!b) throw new Error('falta'); return new Uint8Array(await b.arrayBuffer()); }
    const {data, error} = await sb.storage.from('fotos').download('guia/' + id);
    if (error || !data) throw new Error('falta'); return new Uint8Array(await data.arrayBuffer());
  };

  /* ---------- usuario ---------- */
  const user = {
    async id() { return uid; },
    async canEdit() { return role === 'admin'; },
    async profiles(ids) {
      if (LOCAL) return {};
      const {data} = await sb.from('profiles').select('id,full_name').in('id', ids), o = {};
      (data || []).forEach(x => { o[x.id] = {name:x.full_name}; }); return o;
    }
  };
  const dl = {
    async save({filename, data}) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    }
  };
  // en modo local (demo) sin datos, el árbol sale de las máquinas de la app
  if (LOCAL && env.machines && !Object.keys(loc().nodos || {}).length) {
    const d = loc(), N = d.nodos = {}, P = 'planta'; N[P] = {codigo:'', nombre:'Planta Sagunto', tipo:'planta', padre:null, orden:0};
    env.machines.forEach((m, i) => { const p = String(m.area || 'Otras').split('›').map(x => x.trim()); let par = P;
      p.slice(0, 2).forEach((n, j) => { const id = 'n_' + p.slice(0, j + 1).join('_'); if (!N[id]) N[id] = {codigo:'', nombre:n, tipo:j ? 'grupo' : 'zona', padre:par, orden:i}; par = id; });
      N[m.code || m.id] = {codigo:m.code || m.id, nombre:m.name, tipo:'maquina', padre:par, orden:i}; });
    saveLoc(d);
  }
  return {
    use: async name => {
      if (!LOCAL && !uid) { lastErr = 'nologin'; throw new Error('nologin'); }
      if (name === 'db') return db;
      if (name === 'user') return user;
      if (name === 'assets') return assets;
      if (name === 'ai') return ai;
      if (name === 'downloads') return dl;
      throw new Error('no disponible');
    },
    blobUrl, blobBytes, fetchPath,
    err: () => lastErr
  };
}
