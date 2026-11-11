# V2 etapa 1 — defectos de V1
Objetivo: corregir los defectos de V1 ya reproducidos (plan `docs/V2-PLAN-ETAPA-1.md`, Anexo B). Rama `fix/v2-e1-defectos-v1`. Entrega: un commit por tarea, sin push ni PR. Runner: vitest (`npm run verify`).

## Specs
- S1 Mi área abre la reunión pedida por enlace aunque no esté entre las seis primeras; si no existe o no hay permiso, lo dice y no muestra otra.
- S2 Si falla la lectura de reuniones, Mi área muestra un error con «Reintentar»; «No hay próximas reuniones para preparar» solo si la lectura funcionó.
- S3 El servidor rechaza publicar mientras haya una revisión pendiente desactualizada (`stale`); sin revisión pendiente, o tras reenviar, publicar sigue igual.
- S4 Ante error de red al guardar/publicar se consulta el estado real antes de reintentar; mensaje en español, sin culpar a otra persona si la versión guardada es la propia.
- S5 «Repetir cada semana» respeta «Empezar vacías» y copia las tareas de la plantilla, igual que una creación individual.
- S6 Tras cerrar sesión y entrar con otra cuenta, el lector offline abre para la cuenta nueva y no muestra nada de la anterior.
- S7 Sin red, «Tomar el control» y su confirmación quedan deshabilitados con explicación visible.
- S8 Un filtro Mío / Mi equipo sin resultados muestra un solo mensaje, el del filtro.
- S9 Hallazgos de accesibilidad: validar a mano, corregir lo confirmado, anotar lo descartado. Colores solo en `src/app/tokens.css`.

## Tasks (orden: T1, T7, T6, T8, T4, T3, T5, T2)
- T1 S1,S2 inline — hecho, b6217fe
- T7 S8 inline — hecho, ada759d
- T6 S7 inline — hecho, 3fff48e
- T8 S9 inline — hecho (todo descartado, ver Log); prueba de guardia de contraste
- T4 S5 migración `20261111090000_series_template_prep.sql` — hecho; rls-reviewer sin bloqueantes (L3)
- T3 S4 inline — hecho (`src/lib/editor/recovery.ts`, acción `readEditorSnapshot`)
- T5 S6 inline — hecho (mensaje `ENSURE_SHELL` en `public/sw.js`)
- T2 S3 migración `20261111100000_publish_blocks_stale_review.sql`, commit propio — hecho; rls-reviewer sin bloqueantes (L6)

## Log
L1 (2026-11-11, propietario vía sesión): «Corregí los defectos de V1 de Crono Unidos (etapa 1 del plan de la versión 2) ... Anexo B (sección 9): requisitos S1 a S9 y tareas T1 a T8, en el orden sugerido (T1, T7, T6, T8, T4, T3, T5, T2) ... no hagas push ni abras pull request.»
L2 T8/S9 validación manual, sin escáner (no se levantó el stack):
- Contraste `.pill` (verde, amarillo, gris, rojo) y `.button-primary`, claro y oscuro, calculado desde `tokens.css`: 5.20–8.35, todos ≥ 4.5:1 → descartado. Queda `tests/pill-button-contrast.test.ts` como guardia.
- Nombre accesible del menú de cuenta (`shell.tsx`): el botón no tiene texto visible; las iniciales del avatar son `aria-hidden` → no hay desajuste visible/accesible → descartado.
- `/ingresar` y `/registro`: texto visible «Correo»/«Correo electrónico», «Contraseña», «Nombre visible», «Repetí la contraseña»; el `aria-label` es igual o lo contiene (login: «Correo» ⊂ «Correo electrónico») → cumple → descartado. No se pudo confirmar qué nodo exacto marcó axe.
L3 T4: definición efectiva de `create_meeting_series` = la de 20261022160000 (ninguna migración posterior la toca). La migración nueva reemplaza la firma de 4 args por una de 5 (`p_copy_indications default true`), por lo que hace `drop function` de la vieja; llamadas de 4 args siguen resolviendo. Copia tareas e indicaciones por fecha con `copy_template_area_prep`; todo o nada. rls-reviewer: sin bloqueantes; se agregaron pruebas de anon, miembro sin acceso y plantilla inválida con rollback.
L4 T3: ante error de red al guardar/publicar el editor lee el estado almacenado; «aterrizó» = versión +1 (y, al publicar, nueva revisión publicada). Limitación: la versión no prueba autoría; si otra persona guardó justo en ese instante se vería como propio. Probado con pruebas unitarias del helper; no con E2E de respuesta abortada.
L5 T5: `public/sw.js` acepta `ENSURE_SHELL` y repone los archivos del shell que falten; `Providers` lo pide en cada carga salvo en `/salida`. Probado con el worker simulado (`tests/pwa.test.ts`) y `tests/pwa-shell.test.ts`. **No corrido** el E2E real con dos cuentas en Chromium.
L6 T2: definición efectiva leída con `pg_get_functiondef` tras reproducir todas las migraciones. Se redefinen `publish_revision` y `publish_editor_snapshot` completas (guardas previas conservadas) más 'Review out of date'. `publish_editor_snapshot` compara contra la versión que el publicador cargó y re-basa la revisión a su propio guardado. rls-reviewer: sin bloqueantes; menor aplicado (el permiso `publish` se comprueba antes de revelar la revisión). Decisión a vigilar: un publicador que guardó el borrador por separado lo deja «stale» y no puede reenviarlo (la UI solo ofrece reenviar a quien no publica): debe devolverlo o esperar el reenvío. El plan pide exactamente este rechazo; no se rediseñó la pantalla.
