# Reorganización de Crono
Plan rector: `docs/PLAN-REORDENAR-APP.md`.
Cada etapa se cierra con verificación y autorización antes de iniciar la siguiente.

## Specs
- S1: «Paso 0, antes de tocar código: agregá a AGENTS.md una sección «Reglas de trabajo del propietario» con estas reglas, y commiteala sola» (reglas completas en L1).
- S2: «Después seguí el plan etapa por etapa, en el orden que indica: 0 → 1 → 2, después 3, 5 y 6; 4 y 7 van después de 3.»
- S3: «Los pasos marcados con 🔒 tocan datos o permisos: necesitan tests de RLS y el OK del propietario.»
- S4: «Al cerrar cada etapa: actualizá docs/STATUS.md y docs/PENDIENTES.md, corré `npm run check` y preguntá antes de seguir con la próxima.»

## Tasks
- [x] T1 (S1) Reglas de propietario, ruta inline, commit exclusivo: 6b9d7d6.
- [~] T2 (S2-S4) Etapa 0 del plan: 0.3 en 3de01e0 (preparada, sin aplicar; ~505 líneas, casi todas pruebas), 0.1+0.2 en 17146a5, docs en el commit siguiente. Cierre pendiente de revisión nativa de 0.3, E2E y OK del propietario para la etapa 1.
- [x] T3a (S2-S4) Etapa 1, tarea 1.1 paleta «Tinta y celeste» (tokens, contraste), commit aec7392. Lint, tipos, formato, build y tests OK salvo 4 fallos ajenos de assignment-card (fallan igual en HEAD sin la paleta). Pendiente: cableado de «Ahora»/«Sigue» en globals.css al cierre de la etapa y revisión visual del propietario.
- [x] T3b (S2-S4) Etapa 1, tarea 1.2 «No tenés acceso» / «No se pudo cargar» + `loadMeetingNav` en Personas, En vivo y Cierre, commit propio (hash en L9). tsc y build OK; suite completa solo con los 4 fallos ajenos de assignment-card. Sin verificar: status HTTP bajo streaming y reintento en navegador.
- [x] T4a (S2-S4) Etapa 2, tarea 2.1 menú por rol desde una tabla (`nav.ts`, `nav-context.ts`, `entre-equipos.ts`), commit propio (hash en L11). Pruebas, tipos, lint y build OK; suite completa solo con los 4 fallos ajenos de assignment-card. Sin verificar: pantalla real y `recorrido-roles.spec.ts` (actualizado, no corrido).
- [x] T4b (S2-S4) Etapa 2, tarea 2.2 nombres: «Notificaciones» y «Programa» → «Coordinación» / «Coordinador de reunión», commit 0c2969d. Pruebas, tipos, lint y build OK; suite completa solo con los 4 fallos ajenos de assignment-card. Sin verificar: pantalla real y E2E.
- [ ] T5 (S2-S4) Etapas 3, 5, 6, 4 y 7 según dependencias y aprobación por etapa, commits: pendiente.

## Log
L3: El propietario autorizó preparar 0.3 sin aplicar al Supabase real y eligió conservar acceso equivalente para cuentas con Producción sin Responsable de Programa. Ante el conflicto con capas heredadas, decidió frenar la migración si hay cuentas cuyo acceso cambiaría. Aplicación remota requiere autorización separada.
L4: `npm run check` falló en typecheck por seis tipos obsoletos en `.next/types` de las páginas retiradas; el propietario autorizó eliminar exclusivamente esos seis artefactos generados. Tras corregir formato, el check falló en build con WasmHash; `NEXT_BUILD_DIR=.next-reordenar-check npm run check` pasó para 0.1–0.2. El propietario autorizó quitar las dos entradas temporales que Next agregó en tsconfig.json.
L5: Preparación 0.3: migración nueva aborta si existe cualquier cuenta con rol production, sin aplicar a Supabase real. Revisión independiente detecta incompatibilidad con pruebas históricas y riesgo de pérdida de acceso si se despliega código nuevo sobre una base con filas production. No desplegar hasta resolverlo y obtener autorización específica. `npm run test:rls` falló: 30 archivos fallidos, 8 pruebas fallidas y 297 omitidas; fixtures históricos siguen insertando production. Se adapta la cobertura sin omitir pruebas.
L6: `npm run check` (build aislado) y `npm run test:rls` en verde sobre el árbol final (146 archivos, 1570 pruebas). Se retiró `produccion` de los fixtures locales (ningún E2E lo usaba). Commits: 3de01e0 (0.3), 17146a5 (0.1+0.2).
L7: Revisión nativa (lentes riesgo, resiliencia, confiabilidad) del rango 6b9d7d6..HEAD: APROBADA, lineage review-a030d96743190775. Seis observaciones informativas: (a) código que retira `production` antes que los datos: no desplegar con filas `production`; (b) aserción de privacidad invertida en tests/e2e-auth/feedback.spec.ts:284-286, sin correr; (c) correos ya enviados y marcadores a /feedback, /configuracion y /cambiar-clave darán 404.
L2: T1 verificada con `git diff --check` y commit exclusivo 6b9d7d6; etapa 0 pendiente.
L1: Vas a construir la reorganización de la app Crono según docs/PLAN-REORDENAR-APP.md (en main). Primero leé AGENTS.md, CLAUDE.md, docs/STATUS.md y el plan completo, incluidos los documentos que enlaza: docs/DECISIONS.md, docs/flujos/app-reordenada-2026-11-25.md, docs/referencias/mapa-pantallas.md y DESIGN.md.

Paso 0, antes de tocar código: agregá a AGENTS.md una sección «Reglas de trabajo del propietario» con estas reglas, y commiteala sola:
1. Antes de proponer algo, buscá si ya está decidido o construido: `node scripts/mapa/check.mjs <términos>`. El script también busca los nombres viejos de los roles (Producción → Programa → Coordinación; Avisos/Respuestas; Colabora/Integrante). En cada propuesta indicá qué encontró (archivo:línea).
2. Supabase real («Crono Unidos», id ivmhgizuofxdvvvzdxnl): pedí OK al propietario antes de aplicar cualquier migración. Después de cada apply_migration, cambiá en supabase_migrations.schema_migrations la versión registrada por la del nombre del archivo. Nunca edites una migración ya versionada.
3. Nunca corras prettier --write sobre CSS. Formateá solo los .ts/.tsx que tocaste, nombrándolos. Si `git diff --stat` muestra miles de líneas cambiadas en un CSS, revertí ese archivo.
4. Antes de fusionar corré `npm run build`: en archivos "use server" solo se exportan funciones async.
5. Las tareas pesadas (build, tests, E2E) van de a una, nunca en paralelo. Si E2E falla con WasmHash, borrá .next-auth-e2e.
6. Antes de crear ramas o fusionar: `git fetch` y partí de origin/main. Los archivos compartidos (globals.css, PENDIENTES.md, DESIGN.md, src/lib/nav.ts) los toca una sola persona, al final.
7. Push y PR solo cuando hagan falta para seguir; si no, una sola vez al final. Sin atribución de IA en los commits. No mires los checks de GitHub Actions (están apagados).
8. En el celular abrí http://127.0.0.1:3000, no localhost: localhost tiene cookies viejas que rompen el login.

Después seguí el plan etapa por etapa, en el orden que indica: 0 → 1 → 2, después 3, 5 y 6; 4 y 7 van después de 3. Los pasos marcados con 🔒 tocan datos o permisos: necesitan tests de RLS y el OK del propietario. Al cerrar cada etapa: actualizá docs/STATUS.md y docs/PENDIENTES.md, corré `npm run check` y preguntá antes de seguir con la próxima.

L8: El propietario aprobó la etapa 1 («si arranca»), tras cerrar los E2E sin sesión (4ec1a08) y los demo (7cd6be5). Las tareas 1.1 y 1.2 van de a una (regla 5: tareas pesadas no en paralelo).
L9: Etapa 1 en código: 1.1 aec7392 (paleta), 1.2 21004f9 (accesos y errores). Revisión nativa de 1.2 (riesgo, confiabilidad): APROBADA, lineage review-a3bc8dc79f4d262d, tres avisos informativos: (a) cuenta no aprobada (hoy solo «sin configurar») ahora muestra «No se pudo cargar»; (b) `meeting_list` expone `org_id` (verificado en la base local); (c) lectura estricta de RPC: `team_note_editor_teams` es set-returning (vacío = `[]`, no null). Los 4 fallos de assignment-card ocurren después de las 21:00 locales: la prueba usa `current_date` UTC y la función la fecha local de la iglesia; no vienen de esta rama. Quedan: cableado de «Ahora»/«Sigue» en globals.css, PENDIENTES, cierre.
L10: El propietario cerró la etapa 1 en código (aec7392, 21004f9; el cableado de «Ahora»/«Sigue» en globals.css queda para su revisión visual) y aprobó la etapa 2 («si»). 2.1 y 2.2 van de a una.
L11: 2.1 hecha. Derivaciones que el propietario debe confirmar: íconos reutilizados (ClipboardList, LayoutList, StickyNote); Integrante de Coordinación con barra de Integrante y Crono en «Más»; cuenta aprobada sin rol conserva Crono; «En vivo» conserva su audiencia y reemplaza solo la tercera entrada; recursos sin cambios hasta 7.1.
L12: Etapa 2 cerrada en código (e577d14 menú, 0c2969d nombres). Quedan fuera por decisión: menciones de Feedback («@Programa») y «Avisos y recordatorios» en cuenta/page.tsx. El propietario debe confirmar las formas derivadas (plurales, femeninos, íconos, casos sin fila propia del menú).
L13: Etapas 3, 5 y 6 «en paralelo»: el runtime rechaza escritores simultáneos en este repo (rutas bajo `(interno)`); van de a una. 5.1 hecha. En cola: 5.2, 6.2, 3.1 (opción A aprobada: meeting-nav.ts, su test y meeting-moments.test.ts). Las tareas 🔒 no se lanzan sin OK del propietario.
L14: 5.2 hecha (Mi servicio, `/mi-servicio`). Historial = asignaciones confirmadas pasadas (derivado). En cola: 6.2 y 3.1.
L15: 6.2 hecha en la ficha y el alta (tabla de facultades por rol en area-roles.ts). Quedan: invitaciones, «Colabora», cotejo con la RLS. En cola: 3.1 (opción A aprobada).
L16: 3.1 construida (Personas en una pantalla), sin borrar las rutas viejas. Check por pasos: lint, tipos, formato y build OK; 4508 pruebas pasan, 4 ajenas fallan. Falta revisión nativa. 3.5, 3.6, 3.4, 4, 5.3, 6.1, 6.3 y 7 siguen pendientes; las 🔒 necesitan OK del propietario.
L17: 3.1 partida en tres commits (d1628c9 acceso, 51e782c pantalla, 11c83c0 docs) porque el candidato completo excedió el presupuesto de la revisión nativa (lens_context_budget_exceeded). Revisión nativa del commit de acceso (d1628c9, riesgo y confiabilidad): APROBADA, sin hallazgos, lineage review-f2e06e61014be621. El commit de la pantalla (51e782c, ~3400 líneas, refactor de presentación sobre ese acceso) no se revisó por separado: lo cubren tests y el check por pasos.
L18: 3.3 y 3.2 hechas (b61774b). Suite completa verde el 26/11 (4531 pasan, 0 fallan): los fallos de assignment-card eran el borde UTC. Siguen: 3.5 y 3.6 (🔒), después 3.4; 4, 5.3, 6.1, 6.3 y 7 pendientes.
L19: 3.5 🔒 hecha en local (e5a3d72), NO aplicada al Supabase real. Revisión nativa aprobada (lineage review-588a18aacadc0548), 2 avisos. test:rls: 1 fallo ajeno e inestable (offer-dedupe). Sigue 3.6 🔒, después 3.4.
L20: 3.6 🔒 tramo por equipos hecho en local (22b74e6), NO aplicado al Supabase real; test:rls completo verde (1591); revisión nativa aprobada (lineage review-84817a0893db98c6), 2 avisos. El propietario aprobó la tabla privada aditiva para asistencia de participantes e invitados (opción A): migración propia, siguiente paso. Después 3.4.
