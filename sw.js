// Service worker: la app se abre al instante y, sin cobertura, muestra la última versión guardada.
// Los datos (Supabase) NUNCA se guardan en caché: siempre van a la red.
const V = 'consig-v96';
const VENDOR = ['recursos/vendor/supabase.js', 'recursos/vendor/qrcode.min.js', 'recursos/vendor/jsQR.js', 'recursos/vendor/xlsx.full.min.js', 'recursos/plantilla-fc-se.xlsx'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(VENDOR)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // solo estáticos propios
  const red = fetch(r).then(res => {
    if (res.status === 200) { const c = res.clone(); e.waitUntil(caches.open(V).then(ca => ca.put(r, c)).catch(() => {})); }
    return res;
  });
  // red primero, pero con 5 s de espera máxima: con cobertura mala se sirve la copia guardada
  const tope = new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), 5000));
  e.respondWith(
    Promise.race([red, tope]).catch(() => caches.match(r).then(m => m || red.catch(() => (r.mode === 'navigate' ? caches.match('./') : null)) || Response.error()))
      .then(m => m || Response.error()));
});
