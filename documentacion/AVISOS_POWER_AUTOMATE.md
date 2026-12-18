# Avisos por correo y Teams · guía de montaje

## A. Flujo en Power Automate (una vez)
1. Entra en https://make.powerautomate.com con tu cuenta de Newell → **Crear** → **Flujo de nube instantáneo**.
2. Nombre: `Avisos consignaciones`. Desencadenador: **Cuando se recibe una solicitud HTTP** → Crear.
3. En el desencadenador, "Esquema JSON del cuerpo de la solicitud" → *Generar desde un ejemplo* y pega:
   `{"to":"a@x.com","subject":"Asunto","text":"Texto","link":"https://x","status":"solicitada","code":"C-00001/26","machine":"IMANPACK 3"}`
4. **+ Nuevo paso** → **Condición**: `to` **no es igual a** (vacío).
   - Si es verdadero: acción **Office 365 Outlook · Enviar un correo electrónico (V2)** → Para: `to`; Asunto: `subject`; Cuerpo: `text`.
5. Después (fuera de la condición): acción **Microsoft Teams · Publicar mensaje en un chat o canal** → elige el equipo y canal (o chat). Mensaje: `subject` + salto de línea + `text`.
6. Guarda. Vuelve al desencadenador y **copia la "URL HTTP POST"**: es el valor de `FLOW_URL`.

## B. Supabase
Sigue los pasos 1 a 3 que están al principio de `notify.ts` (función, secretos y webhook).

## C. Prueba
Crea una solicitud de consignación desde la app de técnicos. Debe llegar un correo a los responsables y un mensaje al canal de Teams.
Si no llega: Supabase > Edge Functions > notify > Logs, y Power Automate > Historial de ejecuciones del flujo.
