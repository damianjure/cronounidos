# Recorridos V2 con datos de prueba — 12/11/2026

Rama `integ/v2-e12-e13` (E12 + E13 integradas). Stack Supabase local, datos ficticios. Nada se tocó en producción. No se arregló código: lo que falla o falta queda en `docs/PENDIENTES.md`.

## Línea base (E14 T1, hito 0)

| Capa | Resultado |
| --- | --- |
| `npm run check` (lint, tipos, formato, unitarias, build) | verde: 2866 pruebas pasadas, 3 omitidas, 0 errores de lint |
| `npm run test:rls` | 990/990, 90 archivos |
| `npm run test:concurrency` | 3/3 |
| E2E autenticados (`test:e2e:auth:local`) | 134 pasadas, 20 omitidas, 0 fallas. El script corrió la suite completa aunque se le pasaron 7 specs (ignora los argumentos); incluye `editor-queue`, `logout-cache`, `mio-mi-equipo`, `live-control`, `availability`, `hidden-preacher`, `v2-axe` |
| `tests/e2e/offline-identity.spec.ts` | **no corrió**: falta el navegador de Playwright (`npx playwright install`); descargarlo requiere permiso |

## Recorridos en navegador (móvil 390 px, tema claro, cuenta de administración)

| Recorrido | Resultado |
| --- | --- |
| Armar: Nueva reunión → «Borrador creado» → editor | hecho |
| Publicar con confirmación | hecho |
| Cancelar borrador | hecho; se encontró y corrigió que cancelar una reunión con el vivo iniciado daba un mensaje engañoso (ahora se oculta el botón y la acción explica el motivo) |
| Vivo: iniciar, avanzar, partes | hecho con la cuenta de administración |
| Asignar y confirmar (Puestos → Confirmaciones → cobertura) | solo cubierto por E2E (`flows`, `notices`, `swaps`); sin recorrido manual |

## No verificado (y por qué)

- **T6, lector de pantalla** («Cargando la agenda» tras cargar): requiere VoiceOver con una persona.
- **T7, Google real**: requiere que el propietario configure el proveedor en un Supabase de prueba exclusivo.
- **T8, producción (solo lectura)**: requiere «sí» explícito del propietario.
- **Vivo con segunda cuenta** (relevo, sin controlador, título para quien no lidera), avisos «Canción agregada» y «Disponibilidad actualizada», avatar, escritorio y tema oscuro manual: sin recorrer.
- **offline-identity**: ver arriba.

## Hallazgos nuevos

1. El runner `scripts/run-auth-e2e-local.mjs` ignora los specs que se le pasan: siempre corre todo (~12 min).
2. `tests/e2e/offline-identity.spec.ts` necesita el navegador de Playwright instalado.
