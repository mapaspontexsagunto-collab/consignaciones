#!/usr/bin/env python3
"""Comprobación antes de publicar: python3 fuente/check.py
Falla (código 1) si hay marcas de conflicto, JS inválido, CSS desbalanceado,
páginas generadas desactualizadas o sw.js sin subir de versión."""
import re, subprocess, sys, pathlib, tempfile
R = pathlib.Path(__file__).resolve().parent.parent
err = []
def bad(m): err.append(m); print('✗', m)
files = [p for p in R.rglob('*') if p.is_file() and '.git' not in p.parts and 'node_modules' not in p.parts
         and p.suffix in ('.html', '.js', '.css', '.sql', '.py', '.json', '.ts', '.md') and p.name != 'check.py']
for p in files:
    try: t = p.read_text(errors='ignore')
    except Exception: continue
    if re.search(r'^(<<<<<<< |>>>>>>> )', t, re.M): bad(f'marca de conflicto en {p.relative_to(R)}')
for n in ('gestion.html', 'tecnicos.html'):
    h = (R / n).read_text()
    for i, m in enumerate(re.findall(r'<script>(.*?)</script>', h, re.S)):
        with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as f: f.write(m)
        r = subprocess.run(['node', '--check', f.name], capture_output=True, text=True)
        if r.returncode: bad(f'JS inválido en {n} (script {i}): {r.stderr.splitlines()[0] if r.stderr else ""}')
    for i, c in enumerate(re.findall(r'<style[^>]*>(.*?)</style>', h, re.S)):
        c = re.sub(r'/\*.*?\*/', '', c, flags=re.S); c = re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'', '""', c)
        if c.count('{') != c.count('}'): bad(f'CSS con llaves desbalanceadas en {n} (style {i})')
# páginas generadas al día
snap = {n: (R / n).read_bytes() for n in ('gestion.html', 'tecnicos.html', 'index.html')}
subprocess.run([sys.executable, str(R / 'fuente' / 'build.py')], capture_output=True)
for n, b in snap.items():
    if (R / n).read_bytes() != b: bad(f'{n} estaba desactualizado (ya regenerado: revisa git diff)')
# versión del service worker
cur = re.search(r"consig-v(\d+)", (R / 'sw.js').read_text()).group(1)
try:
    old = subprocess.run(['git', 'show', 'origin/main:sw.js'], capture_output=True, text=True, cwd=R).stdout
    ov = re.search(r"consig-v(\d+)", old).group(1)
    ch = subprocess.run(['git', 'diff', '--name-only', 'origin/main'], capture_output=True, text=True, cwd=R).stdout
    if int(cur) <= int(ov) and re.search(r'\.(html|js|css)$|recursos/', ch): bad(f'sw.js sigue en v{cur}: súbelo (en main hay v{ov})')
except Exception: pass
for n in ('config.js',):
    if re.search(r'service_role|sb_secret|sk-[A-Za-z0-9]{20}|AIza', (R / n).read_text()): bad('clave privada en config.js')
print('OK: todo correcto' if not err else f'{len(err)} problema(s)'); sys.exit(1 if err else 0)
