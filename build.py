#!/usr/bin/env python3
"""Genera gestion.html, tecnicos.html e index.html (selector) a partir de src.html.
Uso: python3 build.py"""
import pathlib
D = pathlib.Path(__file__).parent
src = (D / 'src.html').read_text(encoding='utf-8')

RENDER_GESTOR = r'''const demoWarn = () => DEMO && MODE !== 'demo' ? `<div class="banner amber" style="font-size:15px;text-align:left">⚠️ Modo demo: no se ha leído la conexión a Supabase (config.js vacío, sin subir o en caché). Los datos NO se comparten entre móviles ni entre las dos apps.</div>` : '';
const render = html => { const t = window.RT ? window.RT() : null; (t || $('#app')).innerHTML = (t ? '' : demoWarn()) + html; if (!t) window.scrollTo(0, 0); };'''
RENDER_SIMPLE = "const render = html => { const t = window.RT ? window.RT() : null; (t || $('#app')).innerHTML = html; if (!t) window.scrollTo(0, 0); };"

VARIANTES = {
  'gestion.html':  dict(TITLE='LockLoto · Gestión', MANIFEST='manifest-gestor.json',  ICON='icon-gestor-192.png',  MODE='gestor',  THEME='#1f2937', CONFIG='<script src="config.js"></script>', RENDER=RENDER_GESTOR),
  'tecnicos.html': dict(TITLE='LockLoto · Técnicos', MANIFEST='manifest-tecnico.json', ICON='icon-tecnico-192.png', MODE='tecnico', THEME='#15803d', CONFIG='<script src="config.js"></script>', RENDER=RENDER_SIMPLE),
  # solo para pruebas en local (no se publica: está en .gitignore)
  'demo-local.html': dict(TITLE='LockLoto · pruebas', MANIFEST='manifest-tecnico.json', ICON='icon-tecnico-192.png', MODE='demo', THEME='#1f2937', CONFIG='<script>window.CONFIG={};</script>', RENDER=RENDER_SIMPLE),
}
for fn, v in VARIANTES.items():
    out = src
    for k, val in v.items():
        out = out.replace('__%s__' % k, val)
    out = out.replace('__GUIA_CSS__', (D / 'guia-mod.css').read_text(encoding='utf-8')).replace('__GUIA_DATA__', (D / 'guia-data.js').read_text(encoding='utf-8')).replace('__GUIA_JS__', (D / 'guia-mod.js').read_text(encoding='utf-8'))
    (D / fn).write_text(out, encoding='utf-8')
    print('generado', fn)


LOGO = '<svg viewBox="0 0 100 100" width="110" height="110"><path d="M28 48V34a22 22 0 0 1 44 0v14" fill="none" stroke="#f97316" stroke-width="11"/><rect x="14" y="46" width="72" height="48" rx="12" fill="#f97316"/><circle cx="50" cy="64" r="6.5" fill="#1f2937"/><path d="M46 66l-2 15h12l-2-15z" fill="#1f2937"/><g fill="#fff"><path d="M18 90l9-9h8l-9 9z"/><path d="M38 90l9-9h8l-9 9z"/><path d="M58 90l9-9h8l-9 9z"/></g></svg>'
(D / 'index.html').write_text(f"""<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LockLoto</title><meta name="theme-color" content="#1f2937">
<style>body{{margin:0;font:18px/1.4 Arial,sans-serif;background:#f3f3f2;color:#444;text-align:center;padding:40px 20px}}b{{display:block;font-size:34px;color:#1f2937;letter-spacing:-1px}}b i{{font-style:normal;color:#f97316}}small{{letter-spacing:2px;text-transform:uppercase;color:#777}}a{{display:block;max-width:340px;margin:14px auto 0;padding:16px;border-radius:12px;color:#fff;text-decoration:none;font-weight:700}}</style></head>
<body>{LOGO}<b>Lock<i>Loto</i></b><small>Consignaciones LOTO</small><p style="margin-top:28px">Elige tu acceso:</p>
<a href="gestion.html" style="background:#1f2937">Gestión (responsables)</a><a href="tecnicos.html" style="background:#15803d">Técnicos</a></body></html>""", encoding='utf-8')
print('generado index.html (selector)')
