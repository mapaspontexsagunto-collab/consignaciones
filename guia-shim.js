/* =====================================================================
   Capa de datos de la GUÍA (visor de máquinas, cuadro y procedimiento LOTO).
   El visor original usa una base de documentos tipo Firestore (colecciones
   «nodos» y «fichas») y un almacén de archivos. Aquí se implementan sobre
   Supabase: tabla guia_docs (col, id, data) y bucket privado «fotos»
   (carpeta guia/). Sin CONFIG.SUPABASE_URL funciona en local (pruebas).
   Edita solo el administrador; los demás usuarios activos consultan.
   ===================================================================== */
(function () {
  const CFG = window.CONFIG || {}, LOCAL = !CFG.SUPABASE_URL || !window.supabase;
  const hex32 = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : (Date.now().toString(16) + Math.random().toString(16).slice(2)).padEnd(32, '0').slice(0, 32));
  let sb = null, uid = null, role = 'tecnico', ready = null;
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
  window.__blobUrl = async id => {
    if (LOCAL) return mem.has(id) ? URL.createObjectURL(mem.get(id)) : null;
    const c = signed.get(id); if (c && Date.now() - c.t < 50 * 60e3) return c.u;
    const {data} = await sb.storage.from('fotos').createSignedUrl('guia/' + id, 3600);
    if (!data || !data.signedUrl) return null; signed.set(id, {u:data.signedUrl, t:Date.now()}); return data.signedUrl;
  };
<<<<<<< HEAD
  window.__fetchPath = async path => {
    if (LOCAL) throw new Error('local');
    const {data, error} = await sb.storage.from('fotos').download(path);
    if (error || !data) throw new Error('falta'); return new Uint8Array(await data.arrayBuffer());
  };
=======
>>>>>>> origin/main
  window.__blobBytes = async id => {
    if (LOCAL) { const b = mem.get(id); if (!b) throw new Error('falta'); return new Uint8Array(await b.arrayBuffer()); }
    const {data, error} = await sb.storage.from('fotos').download('guia/' + id);
    if (error || !data) throw new Error('falta'); return new Uint8Array(await data.arrayBuffer());
  };

  /* ---------- usuario y sesión ---------- */
  async function init() {
    if (LOCAL) { role = 'admin'; uid = 'local'; return; }
    const key = ['sb-consig-gestor', 'sb-consig-tecnico'].find(k => localStorage.getItem(k)) || 'sb-consig-gestor';
    sb = supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {auth:{storageKey:key, persistSession:true, autoRefreshToken:true}});
    const {data} = await sb.auth.getSession();
    if (!data.session) throw new Error('nologin');
    uid = data.session.user.id;
    const {data: p} = await sb.from('profiles').select('role,active').eq('id', uid).maybeSingle();
    if (!p || !p.active) throw new Error('inactive');
    role = p.role;
  }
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
  window.__guiaRole = () => role;
  window.claude = {use: async name => {
    ready = ready || init();
    try { await ready; } catch (e) { window.__guiaErr = e.message; throw e; }
    if (name === 'db') return db;
    if (name === 'user') return user;
    if (name === 'assets') return assets;
    if (name === 'downloads') return dl;
    throw new Error('no disponible');
  }};
  window.__guiaReady = () => (ready = ready || init());
})();
