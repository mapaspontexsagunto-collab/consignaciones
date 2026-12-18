# IA de imágenes (✨ Con IA)

Convierte la foto de una máquina o de un cuadro en una imagen limpia y realista sobre fondo blanco.
Solo la ven y la pueden usar los **administradores**.

## Cómo se usa
Fichas → elegir máquina → «Imágenes y documentos» → botón **✨ Con IA** junto a cada imagen.
En el móvil permite hacer la foto en el momento o elegirla de la galería.
La app muestra la foto original y la imagen limpia; hay que **revisar** que no falte ni sobre ningún aparato y pulsar
«Usar la imagen limpia» (o «Repetir», «Usar la foto original», «Descartar»).

## Puesta en marcha en Supabase (una sola vez)
1. SQL Editor → ejecutar `base-de-datos/migraciones/migracion_v10.sql`.
2. Edge Functions → *Deploy a new function* → *Via Editor* → nombre `simplificar-imagen` →
   pegar `base-de-datos/funciones/simplificar-imagen.ts` → desplegar. **Desactivar «Verify JWT»**
   (la función ya comprueba sesión y rol de administrador).
3. Edge Functions → Secrets → crear `OPENAI_API_KEY` con la clave de OpenAI (la clave solo se escribe ahí).
   Opcionales: `IA_LIMITE_DIA` (30 por usuario), `IA_LIMITE_GLOBAL` (100 al día en total),
   `IA_MODELO` (gpt-image-1), `IA_CALIDAD` (low | medium | high; por defecto medium).
4. En OpenAI, el modelo de imágenes puede pedir «Verificar organización».

## Coste y control
- Cada conversión es una llamada de pago a OpenAI. Los límites diarios evitan sorpresas.
- Se apunta cada uso en la tabla `ia_uso` (solo la lee la función).
- Las fotos se envían a OpenAI: no deben salir datos personales.
