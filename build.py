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
    out = out.replace('__GUIA_CSS__', (D / 'guia-mod.css').read_text(encoding='utf-8')).replace('__GUIA_DATA__', (D / 'guia-data.js').read_text(encoding='utf-8')).replace('__GUIA_JS__', (D / 'guia-mod.js').read_text(encoding='utf-8'))
    (D / fn).write_text(out, encoding='utf-8')
    print('generado', fn)

