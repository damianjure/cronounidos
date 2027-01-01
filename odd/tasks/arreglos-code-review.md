# Arreglos del Code Review de Crono Unidos
Base local `ec8b6db7a` de `origin/main`. Los cambios de la copia anterior se recuperaron y quedaron sobre esta revisión. Verificación local con pruebas focalizadas y navegador donde esté disponible.

## Specs

- S1. «Todo el código». Interpretado como resolver los nueve hallazgos de Crono Unidos de la revisión.
- S2. Puestos: coordinar el guardado de asignación y motivo, y limitar la excepción a la fecha.
- S3. En vivo: conservar la última lista de reemplazos si falla la lectura y advertirlo.
- S4. Altas y permisos: recuperar invitaciones pendientes y preservar las propuestas de Responsable de Admin.
- S5. Música: publicar el setlist vacío tras quitar la última canción, enviar la versión vigente y guardar el BPM sin pisar enlaces.
- S6. Disponibilidad y copia sin conexión: asegurar contraste del aviso y una copia válida con más de 100 asignaciones.

## Tasks

- [x] T1 · S2 · SQL y acciones de Puestos, en paralelo con las demás áreas.
- [x] T2 · S3, S6 · En vivo, copia sin conexión y contraste, implementación directa.
- [x] T3 · S4 · Altas, invitaciones y permisos, en paralelo con las demás áreas.
- [x] T4 · S5 · Música y Setlist, en paralelo con las demás áreas.
- [x] T5 · S1 · Integración y pruebas locales.

## Log

- L1. «Todo el código»
- L2. «Resume»
- Se recuperaron las ediciones de la copia temporal y se integraron los cambios posteriores de En vivo y Bandeja.
- Se aplicaron las tres migraciones solo al Supabase de auditoría local. Pasaron 597 pruebas en 39 archivos, TypeScript, build, formato y la comprobación de documentación. ESLint pasó con un aviso anterior en `availability-dates.test.ts`.
- Pasaron seis recorridos de Playwright en escritorio y móvil emulado, repartidos en corridas focalizadas. Se verificaron el contraste con Axe, el motivo de asignación, la recuperación de reemplazos, el manejo de invitaciones, la ficha de Canciones con un cambio concurrente de enlace y el alta unificada.
- La verificación de Setlist, el reintento tras una lectura fallida de invitación y la copia offline de 101 asignaciones se hizo en pruebas focalizadas. La suite completa del repositorio y los dispositivos físicos quedan pendientes para esta revisión.
- L3. «Resume»
- La primera corrida completa encontró dos fallos de permisos. El guardado del motivo ahora verifica el acceso al ensayo antes de validar los datos. El RPC de asignación llama directamente a la función privada que aplica esa guarda.
- Risk: item 2 (guarda de acceso a ensayos privados)
- Después del ajuste pasaron 74 pruebas en 7 archivos. La migración se reaplicó y se comprobó en el Supabase de auditoría local.
- La segunda corrida completa pasó con 10.808 pruebas en 1.095 archivos. Las 14 pruebas que Vitest omite sin conexión a Postgres pasaron por separado en la base de auditoría.
- Playwright repitió Disponibilidad, Responsables y Reemplazos en escritorio y móvil emulado. Pasaron los seis recorridos. La verificación en dispositivos físicos sigue pendiente.
