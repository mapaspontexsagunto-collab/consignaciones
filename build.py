#!/usr/bin/env python3
"""Genera gestion.html, tecnicos.html e index.html (demo) a partir de src.html.
Uso: python3 build.py"""
import pathlib
D = pathlib.Path(__file__).parent
src = (D / 'src.html').read_text(encoding='utf-8')

RENDER_GESTOR = r'''const demoWarn = () => DEMO && MODE !== 'demo' ? `<div class="banner amber" style="font-size:15px;text-align:left">⚠️ Modo demo: no se ha leído la conexión a Supabase (config.js vacío, sin subir o en caché). Los datos NO se comparten entre móviles ni entre las dos apps.</div>` : '';
const render = html => { const t = window.RT ? window.RT() : null; (t || $('#app')).innerHTML = (t ? '' : demoWarn()) + html; if (!t) window.scrollTo(0, 0); };'''
RENDER_SIMPLE = "const render = html => { const t = window.RT ? window.RT() : null; (t || $('#app')).innerHTML = html; if (!t) window.scrollTo(0, 0); };"

VARIANTES = {
  'gestion.html':  dict(TITLE='Consignaciones · Gestión', MANIFEST='manifest-gestor.json',  ICON='icon-gestor-192.png',  MODE='gestor',  CONFIG='<script src="config.js"></script>', RENDER=RENDER_GESTOR),
  'tecnicos.html': dict(TITLE='Consignaciones',           MANIFEST='manifest-tecnico.json', ICON='icon-tecnico-192.png', MODE='tecnico', CONFIG='<script src="config.js"></script>', RENDER=RENDER_SIMPLE),
  'index.html':    dict(TITLE='Consignaciones · DEMO',    MANIFEST='manifest-demo.json',    ICON='icon-tecnico-192.png', MODE='demo',    CONFIG='<script>window.CONFIG={};</script>', RENDER=RENDER_SIMPLE),
}
for fn, v in VARIANTES.items():
    out = src
    for k, val in v.items():
        out = out.replace('__%s__' % k, val)
    (D / fn).write_text(out, encoding='utf-8')
    print('generado', fn)

# ---- Guía (visor de máquinas del compañero) -> guia.html ----
g = (D / 'guia-src.html').read_text(encoding='utf-8')
g = g.replace('__CONFIG__', '<script src="config.js"></script>').replace('__SHIM__', (D / 'guia-shim.js').read_text(encoding='utf-8'))
(D / 'guia.html').write_text(g, encoding='utf-8')
print('generado guia.html')
