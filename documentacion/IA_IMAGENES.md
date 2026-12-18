# IA de imágenes (✨ Con IA)

Convierte la foto de una máquina o de un cuadro en una imagen limpia y realista sobre fondo blanco.
Solo la ven y la pueden usar los **administradores**.

## Cómo se usa
Fichas → elegir máquina → «Imágenes y documentos» → botón **✨ Con IA** junto a cada imagen.
En el móvil permite hacer la foto en el momento o elegirla de la galería.
La app muestra la foto original y la imagen limpia; hay que **revisar** que no falte ni sobre ningún aparato y pulsar
«Usar la imagen limpia» (o «Repetir», «Usar la foto original», «Descartar»).

## Usar Gemini (Google) en vez de OpenAI
- Crea una clave en Google AI Studio y guárdala en Supabase → Edge Functions → Secrets como `GEMINI_API_KEY`
  (solo ahí, nunca en el chat ni en el código). Con ella la función usa Gemini automáticamente.
- Opcionales: `IA_PROVEEDOR` (`gemini` | `openai`), `IA_MODELO_GEMINI` (por defecto `gemini-2.5-flash-image`),
  `IA_MODELO_GEMINI_VISION` (por defecto `gemini-2.5-flash`, para «Detectar con IA»).
- Después de actualizar el archivo, vuelve a pegarlo en la función y pulsa Deploy.

## Marcar los aparatos del cuadro
Fichas → máquina → pestaña **Cuadro** (con la foto del cuadro abierto subida):
- **✏️ Marcar aparatos:** arrastra un recuadro sobre cada aparato; después le pones código, nombre y tipo y
  eliges de qué puntos de tensión depende. En el editor hay «↔ Redibujar el recuadro» y «🗑 Eliminar aparato».
- **✨ Detectar con IA:** la IA propone los aparatos de golpe (marcados «Propuesto por la IA: revisar»).
  Hay que **revisarlos y corregirlos**: es una ayuda, no un resultado fiable.
- La vista «Simplificado» del cuadro se dibuja sola a partir de los aparatos marcados.

## Puesta en marcha en Supabase (una sola vez)
1. SQL Editor → ejecutar `base-de-datos/migraciones/migracion_v10.sql`.
2. Edge Functions → *Deploy a new function* → *Via Editor* → nombre `simplificar-imagen` →
   pegar `base-de-datos/funciones/simplificar-imagen.ts` → desplegar. **Desactivar «Verify JWT»**
   (la función ya comprueba sesión y rol de administrador).
3. Edge Functions → Secrets → crear `OPENAI_API_KEY` con la clave de OpenAI (la clave solo se escribe ahí).
   Opcionales: `IA_LIMITE_DIA` (30 por usuario), `IA_LIMITE_GLOBAL` (100 al día en total),
   `IA_MODELO` (gpt-image-1), `IA_CALIDAD` (low | medium | high; por defecto medium),
   `IA_MODELO_VISION` (gpt-4.1, para «Detectar con IA»).
   Si ya habías desplegado la función, **vuelve a pegar el archivo y desplegar** para que incluya «Detectar con IA».
4. En OpenAI, el modelo de imágenes puede pedir «Verificar organización».

## Coste y control
- Cada conversión es una llamada de pago a OpenAI. Los límites diarios evitan sorpresas.
- Se apunta cada uso en la tabla `ia_uso` (solo la lee la función).
- Las fotos se envían a OpenAI: no deben salir datos personales.
