# Ola 3 — sistema visual, accesibilidad de formularios y funciones nuevas

Objetivo: cerrar la Ola 3 del plan de mejoras con las funciones P3 elegidas por el propietario.
Rama: `codex/ui-audit-second-pass`; migraciones solo locales hasta la activación final autorizada. Runner: Vitest + PGlite + Playwright.

## Specs

- **S1 — Tokens y tamaños (plan 12 y 14):** "Definiría `--space-*`, `--text-*` y `--status-*`." y "sacaría los textos de 11–12 px y agrandaría el link "Ver agenda pública", que mide 18 px de alto." Mínimo 13 px para texto secundario.
- **S2 — Tipografía (plan 13):** respuesta del propietario: "Fuente web propia (Recomendado)". Fuente parecida a Avenir, igual en todos los dispositivos; se sirve desde el propio sitio (sin pedidos a terceros en runtime).
- **S3 — Calendario (plan 8):** "un "+" en cada día vacío genera ruido, los títulos aparecen cortados ("DEMO 01 · Celebraci…") y la leyenda está escondida en un desplegable. Mostraría el "+" solo al pasar el mouse, al enfocar o en el día seleccionado."
- **S4 — Campos accesibles (plan 5):** "Crear un componente `Field` único (etiqueta, ayuda, error, `aria-invalid`) y migrar los formularios grandes a él".
- **S5 — Funciones P3:** respuestas del propietario: "Imprimir / PDF,Agregar a mi calendario,Canciones ampliadas,Reuniones en serie" y "Intercambio de turnos,Reportes de administración,Primer uso guiado".
- **S6 — Activación:** respuesta: "Sí, compartido + Preview". Al terminar, migraciones al Supabase compartido `ivmhgizuofxdvvvzdxnl` y despliegue Preview; sin Production ni push a `main`.

## Tasks

| ID | Specs | Contenido | Estado |
|----|-------|-----------|--------|
| U1 | S1 | Tokens de espacio/texto/estado y mínimos de 13 px; link del sidebar 44 px | hecho · `c26baa6`; `design-tokens.test.ts` RED 5 → GREEN |
| U2 | S2 | Fuente web autoalojada | hecho · `c26baa6`; Nunito Sans vía `next/font` |
| U3 | S3 | Calendario: "+" contextual, leyenda visible, títulos completos | hecho · `c26baa6`; `calendar-legend.test.ts` + E2E `calendar-ux.spec.ts` |
| U4 | S4 | Componente `Field` y migración de formularios grandes | hecho · `c26baa6`; `Field` aplicado a campos nuevos (alcance acotado, ver L2) |
| P1 | S5 | Imprimir / PDF de la reunión | hecho · `c26baa6`; `print-sheet.test.ts` + E2E `print.spec.ts` |
| P2 | S5 | `.ics` con mis asignaciones | hecho · `f24d6cc`/`ee0237f`; RPC + `.ics` RFC 5545 + ruta `no-store` |
| P3 | S5 | Canciones: tonalidad, BPM, letra/acordes, última vez | hecho · `f24d6cc`/`ee0237f`; tonalidad por interpretación, BPM, letra, última vez |
| P4 | S5 | Reuniones en serie desde plantilla | hecho · `f24d6cc`/`ee0237f`; serie semanal transaccional (máx. 12) |
| P5 | S5 | Intercambio de turnos | hecho · `f24d6cc`/`ee0237f`; solo puestos; E2E `swaps.spec.ts` |
| P6 | S5 | Reportes de administración | hecho · `f24d6cc`/`ee0237f`; `/administracion/reportes` |
| P7 | S5 | Primer uso guiado | hecho · `f24d6cc`/`ee0237f`; lista en Inicio para administración |
| A1 | S6 | Supabase compartido + Preview | hecho · 13 migraciones con md5 verificado; Preview `dpl_53BBozrxZ9Bh2n2dyACUQkZihHe7`; QA con sesión pendiente (SSO) |

## Log

- **L1 (22/10/2026, propietario):** objetivo de sesión "termina todas las olas y si necesitas una respuesta hacemela ahora"; respuestas registradas en S2, S5 y S6.
- **L2:** U4 acotado tras verificar: `useFormFeedback` ya vincula errores en los formularios cliente; los formularios de servidor muestran errores de página con `role="alert"`. `Field` se aplicó a los campos nuevos.
- **L3:** Verificación local final: unit+SQL **526/70**, lint (1 warning preexistente) y tipos; E2E base **87**, autenticada **59**/1 omitido, `/crono` **8/8**, sin retries. Fallos intermedios corregidos: contrato `SECURITY DEFINER` (guarda privada en series), aviso de cambio enviado a quien no podía decidir, selector de alertas en E2E y tests que contaminaron una corrida en curso (el build también chequea tipos de tests).
- **L4 (22/10/2026):** A1. Migraciones aplicadas vía MCP (`db push` del CLI pedía credencial interactiva) envueltas en `execute` con md5 del archivo y de cada función; 0 avisos al activar, cron presente, RLS y advisors sin novedades. Preview por `vercel deploy` sin push; alias de rama actualizado. Smoke anónimo bloqueado por SSO de Vercel.
