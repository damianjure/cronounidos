# Auditoría de pantallas · 18 · Análisis después de publicar (PR #317)

Fecha: 07/12/2026 · código `d9b8681` (igual a `origin/main` 48cf13a en `src/`, `supabase/` y `tests/`). Solo análisis: no se tocó código.

## Corridas

| Chequeo | Resultado |
|---|---|
| lint, tipos, formato, build | sin errores |
| `npm test` (incluye 182 archivos de permisos) | 5576 pasan, 13 omitidos |
| e2e con sesión | 185 pasan, 0 fallan, 21 omitidas (12 líneas `Error: aborted` del servidor, no investigadas) |
| concurrencia | 13 de 13 |
| Supabase real | migraciones hasta `20261231100000` |
| Vercel sobre 48cf13a | success |

## Callejones sin salida (2)

1. Editor de una reunión terminada o cancelada: «Ver agenda pública publicada» lleva a «no encontrada». El botón mira `publishedRevisionId` (`src/components/editor/meeting-editor.tsx:1558`) y la función `public_agenda` exige `status='published'`. Roles vistos: Admin, Coordinación, Integrante de Programa.
2. Recursos › Materiales: «Repertorio» se muestra a todos (`src/components/material/materials-library.tsx`) y la pantalla responde «No tenés acceso». Roles vistos: Pastor, Integrante de Programa.

## Pantallas largas (360 px, ventana de 800 px)

| Pantalla | Largos | Observación |
|---|---|---|
| Recursos › Contenidos › Catálogo | 24,5 | Todo junto, sin paginar, con 4 acciones por fila |
| Contenido de un equipo (reunión de 5 momentos) | 7,9 | Cada momento abre su formulario y repite el párrafo explicativo |
| Personas de la reunión (ver todos) | 4,9 | |
| Contenidos por reunión | 4,8 | |
| Personas; editor de reunión de 12 momentos | 4,3 | |
| Historial; Cobertura › Personas | 4,0 a 4,1 | Crecen con los datos |
| Avisos, Feedback, Cronograma, Respuestas, Repertorio, Mi equipo | 3,1 a 3,5 | |

Con la reunión límite de 200 momentos: contenido por equipo 72 largos, editor 27, programa 20.
Ninguna pantalla tiene desplazamiento horizontal.

## Repetidos y código sin uso

- Párrafo «Los cambios quedan en borrador…» y «Los campos marcados con *…» repetidos en cada momento (contenido por equipo).
- `respondLiveReplacement` en `src/lib/staffing-actions.ts` sin uso (la pantalla usa `src/lib/confirmation-actions.ts`).
- Sin uso: `src/components/meeting/positions-coverage.tsx`, `positionRows`, `TeamReadyStrip`, `linkPerson`.
- Hay enlaces internos que todavía pasan por direcciones viejas que redirigen (`/cronograma/contenidos`, `/repertorio`, `/disponibilidad/equipo`). Funcionan.
- Rutas retiradas: sin enlaces apuntándoles; redirigen.

## Diseño (`auditar-diseno.mjs`, pliegues abiertos, Admin)

52 pantallas: 37 sin fallas, 15 con 25 fallas y 68 dudas; igual en claro y oscuro.

| Pantalla | Regla | Medido |
|---|---|---|
| `/inicio` | texto-titulo | h3 20px |
| `/recursos` | campo-sin-caja | 1.00:1 |
| `/avisos` | texto-titulo | h2 14px |
| `/avisos` | texto-titulo | h2 14px |
| `/avisos` | estructura-enlace-subrayado | subrayado fuera de <p> |
| `/cronograma/…` | texto-titulo | h1 20px |
| `/cronograma/…` | texto-peso | 900 |
| `/cronograma/…/personas` | texto-titulo | h2 14px |
| `/cronograma/…/personas` | elegir-select (pliegues abiertos) | 30 opciones |
| `/cronograma/…/personas` | vacio-suelto (pliegues abiertos) | texto de vacío fuera de EmptyState |
| `/cronograma/…/observacion` | vacio-suelto | texto de vacío fuera de EmptyState |
| `/` | texto-titulo | h2 14px |
| `/en-vivo/…` | texto-titulo | h1 16px |
| `/en-vivo/…` | texto-titulo | h2 24px |
| `/en-vivo/…` | texto-titulo | h3 14px |
| `/en-vivo/…` | texto-peso | 900 |
| `/en-vivo/…` | vacio-suelto | texto de vacío fuera de EmptyState |
| `/cobertura?month=2026-12` | acento-familias | 2 familias (amarillo, rojo); esta: rojo, 4 usos |
| `/cobertura?month=2026-12` | acento-familias | 2 familias (amarillo, rojo); esta: amarillo, 1 usos |
| `/personas/…` | elegir-select (pliegues abiertos) | 30 opciones |
| `/recursos?tab=canciones` | campo-sin-caja | 1.00:1 |
| `/mi-servicio?tab=disponibilidad` | vacio-suelto | texto de vacío fuera de EmptyState |
| `/reuniones/…` | texto-titulo | h2 16px |
| `/cronograma/catalogos?volver=nueva` | vacio-suelto | texto de vacío fuera de EmptyState |
| `/feedback/admin` | estructura-enlace-subrayado | subrayado fuera de <p> |

## Conflictos

La publicación entró sin conflictos. Quedan abiertos el PR #316 (cerrar `/puestos`, que #317 ya hizo) y el #313 (dependencias).

## Alcance y límites

- Recorrido de solo lectura con 9 de las 21 cuentas ficticias de «Iglesia Demo Pasada», hasta 3 ejemplos por tipo de dirección. Las acciones de guardar se cubren solo con las pruebas automáticas.
- No se probó celular real ni se navegó producción. No se corrió `medir-aire.mjs`.
- Los largos dependen de los datos ficticios (61 canciones).
