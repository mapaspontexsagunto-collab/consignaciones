# Orden de ejecución (solo en el proyecto Supabase de LockLoto)

schema.sql → v3 → v4 → v5 → v6 → v7 → v8 → v9 → v10 → v11 → v12 → v13 → v14 → v15

- Cada migración es idempotente: se puede repetir.
- NO vuelvas a ejecutar `schema.sql` entero en una base con datos (tiene `drop … cascade`).
- Si lo hicieras, repite después v4, v9, v12, v13, v14 y v15 para recuperar los triggers.
- Nunca ejecutes estos archivos en el proyecto del Almacén.
