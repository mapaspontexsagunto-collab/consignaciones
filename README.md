# LockLoto · Consignaciones (LOTO)

Aplicación web (PWA) para gestionar consignaciones LOTO en la planta de Sagunto.
Páginas estáticas en GitHub Pages + base de datos y usuarios en Supabase.

**Direcciones publicadas** (no cambian, las usan las apps instaladas y los QR impresos):

| Página | Para quién |
|---|---|
| `…/consignaciones/` (`index.html`) | Selector de acceso |
| `…/consignaciones/gestion.html` | Responsables / administración |
| `…/consignaciones/tecnicos.html` | Técnicos (cuenta compartida) |
| `…/consignaciones/guia.html#CODIGO` | Enlace antiguo a la guía de una máquina (redirige) |

## Estructura

```
index.html · gestion.html · tecnicos.html   Páginas GENERADAS (no se editan a mano)
guia.html                                   Redirección de los QR antiguos
manifest-gestor.json · manifest-tecnico.json  Manifiestos de instalación (PWA)
sw.js                                       Service worker (caché; subir la versión en cada publicación)
config.js                                   Conexión a Supabase (URL y clave pública)

fuente/                                     LO QUE SE EDITA
  src.html                                  Código de la aplicación (origen de las 3 páginas)
  guia-mod.js · guia-mod.css · guia-data.js Módulo de la Guía LOTO (se incrusta al construir)
  build.py                                  Genera las páginas de la raíz

recursos/                                   Lo que carga la aplicación
  plantilla-fc-se.xlsx                      Plantilla del Excel FC-SE (no tocar el formato)
  logo-*.png · icon-*.png                   Logos e iconos de la app

base-de-datos/                              Supabase (se ejecutan a mano en el SQL Editor)
  schema.sql                                Esquema inicial
  migraciones/                              migracion_v3 … v13, en orden (ver ORDEN.md)
  importaciones/                            Cargas de datos ya realizadas
  mantenimiento/                            Scripts de limpieza
  funciones/notify.ts                       Función de avisos
  funciones/simplificar-imagen.ts           Función de IA de imágenes (✨ Con IA)

documentacion/                              Guías (avisos con Power Automate, IA de imágenes)
```

## Cómo se trabaja

1. Editar los archivos de `fuente/`.
2. Construir las páginas (desde la raíz del repositorio):
   ```bash
   python3 fuente/build.py
   ```
3. Subir `sw.js` de versión (`const V = 'consig-vNN'`) para que los móviles recojan los cambios.
4. Publicar (PR a `main`); GitHub Pages sirve la raíz del repositorio.

Para probar en local: `python3 -m http.server 8765` en la raíz y abrir `demo-local.html`
(página de pruebas con datos en el navegador; se genera al construir y no se publica).

## Reglas

- No mover `index.html`, `gestion.html`, `tecnicos.html`, `guia.html`, los manifiestos ni `sw.js`:
  su ruta fija el alcance de las apps instaladas y de los QR.
- Nunca subir la clave `service_role` ni contraseñas. En `config.js` solo va la clave pública.
- Los Excel que genera la app conservan siempre el formato de `recursos/plantilla-fc-se.xlsx`.
