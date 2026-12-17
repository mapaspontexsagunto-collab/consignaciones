# Cuentas de Viaje (iOS, xtool)

App iOS nativa (SwiftUI + SwiftPM) para repartir gastos de viajes. 100 % local: viajes en
`viajes.json` y fotos de tickets en `Tickets/` dentro de la carpeta Documentos de la app.

## Compilar e instalar (en tu máquina, con xtool configurado)

```bash
xtool setup        # una vez: Apple ID + SDK de iOS
xtool devices      # comprueba que ves el iPhone
xtool dev          # compila, firma e instala
```

Cambia `bundleID` en `xtool.yml` por uno tuyo único (p. ej. `com.tunombre.CuentasViaje`).

## Funciones
- Varios viajes, viajeros y gastos (importe en €, quién pagó, quién participa, fecha).
- Foto de ticket desde cámara o galería.
- Liquidación: saldos y mínimas transferencias (cálculo en céntimos).
- PDF con gastos, saldos, transferencias y una página por ticket; compartir/guardar.
