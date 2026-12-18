# Contexto: app iOS "Cuentas de Viaje" con xtool

Resumen de la sesión en la nube, para retomar el trabajo en local con Claude Code.

## Objetivo
App iOS nativa (SwiftUI + SwiftPM, compilada con **xtool**, sin Xcode) para repartir gastos de viajes.
Basada en la PWA `mapaspontexsagunto-collab/viajes` (index.html, usa Supabase), pero **100 % local**
y escrita desde cero.

## Decisiones del usuario
- Datos solo en el dispositivo (sin Supabase, sin red, sin invitaciones ni tiempo real).
- Incluir exportación a **PDF** y **fotos de tickets** (cámara o galería).
- App nueva, independiente de la web.

## Diseño (ECC)
- **Enfoque:** app nativa SwiftUI, iOS 17+, almacenamiento local. Se compila con `xtool dev`
  (Package.swift + xtool.yml). Necesita Apple ID, iPhone por USB y el binario `xtool`.
- **Componentes:** `Models.swift` (Trip/Traveler/Expense, `Money`), `Settlement.swift` (reparto y
  transferencias mínimas en céntimos), `Store.swift` (JSON `viajes.json` + fotos JPEG en
  `Documents/Tickets`), vistas `TripsView`, `TripDetailView`, `ExpenseFormView` (PhotosPicker +
  cámara), `SettlementView`, `PDFExporter.swift` (UIGraphicsPDFRenderer, A4, una página por ticket).
- **Conectividad:** todo dentro de la app (estado `@Observable` en SwiftUI); sin red.
  Despliegue: `xtool dev` empaqueta, firma con el Apple ID e instala por USB.

## Dónde está el código
- Rama `claude/inspiring-ritchie-syuqaj` de `mapaspontexsagunto-collab/consignaciones`
  (commit `d54c96c`), carpeta `CuentasViaje/`.
- Se fusionó en `main` por PR #72 (squash `005d61d`), pero el commit `dd81be0` borró la carpeta.
- Para recuperarla en local:
  ```bash
  git fetch origin
  git checkout 005d61d -- CuentasViaje
  ```
  (o `git checkout origin/claude/inspiring-ritchie-syuqaj -- CuentasViaje`).

## Estado
- El código **no se ha compilado ni probado nunca** (la sesión en la nube no tiene Swift ni xtool).
  Es probable que haya errores de compilación menores en el primer `xtool dev`.
- Sin icono de app y sin pruebas automáticas.
- `xtool.yml` tiene `bundleID: com.example.CuentasViaje`: hay que cambiarlo por uno propio único.

## Bloqueo actual: instalar xtool en Windows
- Equipo: portátil Dell de trabajo (Newell), Windows 11. xtool en Windows requiere **WSL2**.
- La virtualización está **Habilitada** (Administrador de tareas > Rendimiento > CPU).
- `wsl --install -d Ubuntu` activó `VirtualMachinePlatform` y pidió reiniciar, pero tras varios
  reinicios `wsl -l -v` sigue diciendo "no tiene distribuciones instaladas".
- Pendiente de probar (PowerShell como administrador):
  ```bash
  wsl --status
  dism.exe /online /get-featureinfo /featurename:VirtualMachinePlatform
  dism.exe /online /get-featureinfo /featurename:Microsoft-Windows-Subsystem-Linux
  wsl --install --no-distribution
  wsl --install -d Ubuntu --web-download
  ```
- Posible causa: políticas de TI que bloquean WSL o la descarga de Ubuntu. Alternativas: pedir a TI
  que lo habilite, o compilar desde un Mac.
- Remote Control de Claude está desactivado por política de la organización, por eso la sesión en la
  nube no puede tocar el PC. Solución: ejecutar Claude Code en local (app de escritorio en modo
  Local, o CLI `claude` dentro del repo).

## Pasos para instalar en el iPhone (cuando xtool funcione)
1. `xtool setup` (Apple ID; en Linux/Windows pide también `Xcode.xip` de Apple).
2. Cambiar `bundleID` en `xtool.yml`.
3. iPhone: conectar por USB, Confiar, activar Modo de desarrollador.
4. `xtool devices`, luego `xtool dev` dentro de `CuentasViaje/`.
5. Ajustes > General > VPN y gestión de dispositivos > Confiar en el desarrollador.
6. Con Apple ID gratuito la app caduca a los 7 días (repetir `xtool dev`).

## Otros cambios en `main` hechos por el usuario
- `f1b6d00` reorganizó `consignaciones` en `fuente/`, `recursos/`, `base-de-datos/`,
  `documentacion/`.
