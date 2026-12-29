# Guía obligatoria para Codex — cronounidos

Leé este archivo y el índice `docs/README.md` ANTES de empezar; de ahí, lo esencial es `docs/STATUS.md`, `docs/PENDIENTES.md` y `docs/DECISIONS.md` (este último es largo: buscá lo que toca la tarea con la regla 1 en vez de leerlo entero). El resto de `docs/` se abre cuando la tarea lo nombra o el índice lo señala; los documentos con fecha son registros de una pasada, no estado vigente. El estado vigente está en `docs/STATUS.md` y debe actualizarse con cada cambio de estado. El alcance del MVP está aprobado en `docs/PRD.md` y las decisiones en `docs/DECISIONS.md`. Lo que sigue está en `docs/PENDIENTES.md` (el plan de versiones en `docs/ROADMAP-V2.md`); trabajá con commits pequeños, tests y verificación.

## Reglas de trabajo del propietario

1. Antes de proponer algo, buscá si ya está decidido o construido: `node scripts/mapa/check.mjs <términos>`. El script también busca los nombres viejos de los roles (Producción → Programa → Coordinación; Avisos/Respuestas; Colabora/Integrante). En cada propuesta indicá qué encontró (archivo:línea).
2. Supabase real («Crono Unidos», id ivmhgizuofxdvvvzdxnl): pedí OK al propietario antes de aplicar cualquier migración. Después de cada apply_migration, cambiá en supabase_migrations.schema_migrations la versión registrada por la del nombre del archivo. Nunca edites una migración ya versionada. Creá cada migración nueva con `npm run migracion:nueva -- nombre_en_snake_case`: la versión queda después de todas las existentes (hay migraciones con fecha futura) y `tests/migration-order.test.ts` rechaza una que se ordene antes. No inventes fechas ni rangos reservados.
3. Nunca corras prettier --write sobre CSS. Formateá solo los .ts/.tsx que tocaste, nombrándolos. Si `git diff --stat` muestra miles de líneas cambiadas en un CSS, revertí ese archivo.
4. Antes de fusionar tiene que pasar el build, que `npm run verify` ya incluye: en archivos "use server" solo se exportan funciones async.
5. Las tareas pesadas (build, tests, E2E) van de a una, nunca en paralelo. Si E2E falla con WasmHash, borrá .next-auth-e2e.
6. Antes de crear ramas o fusionar: `git fetch` y partí de origin/main. Los archivos compartidos (globals.css y `src/app/styles/`, PENDIENTES.md, DESIGN.md, src/lib/nav.ts) los toca una sola persona, al final. Si al traer `main` choca `docs/STATUS-HISTORIAL.md` o «Últimos cambios» de `docs/STATUS.md` (cada rama agrega su entrada arriba), el conflicto es siempre el mismo: conservá las dos entradas, la tuya primero, y no toques el resto. Un merge que solo cambia `.md` no pide otra verificación completa antes del push.
7. Push y PR solo cuando hagan falta para seguir; si no, una sola vez al final. Sin atribución de IA en los commits. No mires los checks de GitHub Actions (están apagados). **Se verifica y se sube una vez por tanda** (18/12/2026): cada subsesión corre lint, tipos y los tests de lo que tocó, deja su commit y termina, sin suite completa, push ni PR. La sesión principal junta hasta 4 ramas terminadas sobre `origin/main` en un worktree limpio con sus propias dependencias, corre `npm run verify` una vez, sube desde ese mismo worktree y abre un solo PR. Los cambios de permisos o migraciones van en una tanda aparte. El detalle está en [CONTRIBUTING.md](CONTRIBUTING.md).
8. En el celular abrí http://127.0.0.1:3000, no localhost: localhost tiene cookies viejas que rompen el login.
9. Informes de pasadas, capturas y videos van al repo [Crono-Docu](https://github.com/damianjure/Crono-Docu), no a este. Acá entran solo imágenes de hasta 300 KB que use un documento vigente (lo vigila `tests/repo-weight.test.ts`).
10. **Evidencia, no solo tests.** Tests, lint y build en verde son el piso, no la prueba de que algo funciona. Un cambio está terminado cuando se muestra que funciona en la app corriendo (local, con el Supabase local y logins reales):
    - **Comportamiento o pantalla:** recorrer el caso cambiado y los vecinos que podría romper (E2E con `npm run test:e2e:auth:local -- <specs>` o el navegador), con la salida o capturas. Para quién cambia: probalo con cada rol afectado.
    - **Velocidad:** medir antes y después en las mismas condiciones (llamadas a Supabase, pasos encadenados, ms) y mostrar la tabla. Sin medición no se dice «más rápido».
    - **Datos, migraciones, RLS:** la consulta antes y después, con su resultado (en el Supabase real, solo con el OK de la regla 2).
    - **Test nuevo:** romper a propósito lo que cuida y mostrar que falla; un test que no puede fallar no es evidencia.
    - En el PR y en el informe al propietario va esa evidencia (números, salida, enlaces a capturas en Crono-Docu) y también lo que **no** se pudo comprobar y por qué. Sin evidencia, el cambio no está terminado.

## Arquitectura y UX
- Next.js App Router + TypeScript strict + Tailwind + shadcn/ui + dnd-kit + Supabase + Vercel; sin FastAPI para MVP.
- Diseño: `src/app/tokens.css` es la única fuente de colores y tokens (reglas de diseño: `DESIGN.md`; detalle de cada pantalla: `docs/DESIGN-PANTALLAS.md`); nunca escribir colores literales en componentes ni CSS. Cambios de paleta o estilo se hacen en ese archivo.
- PWA desde el día uno, interfaz mobile-first; escritorio de mayor densidad; selector Desktop/Mobile SOLO desde navegador de escritorio; temas claro, oscuro y sistema.
- Timeline editable con drag táctil por handle, alternativa accesible mediante botones/teclado, cálculo inmediato de horas y rollback cuando falle la persistencia.
- Datos normalizados: personas, equipos, roles, asignaciones, canciones, anuncios y mensajes son entidades; custom fields no reemplazan columnas fundamentales.
- Reunión publicada y borrador de edición deben permanecer separados. Ninguna API pública debe filtrar notas, datos privados o borradores.
- Los cambios en plantillas afectan solo nuevas instancias por defecto; la actualización de anteriores requiere selección explícita.
- Cronograma principal lineal con subactividades paralelas; detección de asignaciones simultáneas y excepción con motivo.
- Roles critical/required/optional; cobertura = posiciones requeridas confirmadas / posiciones requeridas. Rojo <60%, amarillo 60–89%, verde >=90% SOLO si todos los roles críticos están confirmados; sin posiciones => gris.
- Confirmaciones: pendiente/confirmado/no_disponible; manuales, individuales o masivas por persona; al duplicar se reinician a pendiente (salvo quien ya dijo «puedo» para el día nuevo, que entra confirmado); conservar rechazo y reemplazo en historial.
- En vivo: transiciones autorizadas, cronómetros basados en instantes reales, hora planificada vs real, adelanto/demora, ETA estimada, Realtime y cierre explícito.
- A los 10 minutos del cierre efectivo: crear solicitudes de feedback idempotentes y notificaciones internas; email cuando exista proveedor configurado. Texto privado legible por la persona autora, por administradores y, solo si la autora los menciona con `@`, por el Responsable o el equipo mencionado (las personas del equipo que trabajaron en esa reunión); sin mención, solo autora y administradores (DECISIONS.md, E20).

## Seguridad
- Supabase Auth con aprobación de usuarios nuevos, autorización granular por equipo/acción y Row Level Security en todas las tablas expuestas.
- Separar acceso `anon` público del usuario autenticado; sin cuenta no se ve ninguna lista de reuniones. Solo quien tiene el enlace de una reunión publicada ve sus actividades, horario y duración, más la iglesia, el título, la serie y la última actualización; si terminó o se canceló, solo eso con su título, iglesia, día y hora. Nunca personas (27/12/2026).
- Prohibido exponer `service_role`, secretos o tokens en cliente, GitHub o `NEXT_PUBLIC_*`; usar variables seguras del servidor.
- Crear migraciones reproducibles en `supabase/migrations/` y pruebas RLS; no modificar los Supabase de caja-chica ni docu-media-us.
- No copiar datos reales de personas, teléfonos, notas o feedback en semillas; usar datos ficticios.

## Criterios de entrega
Lint, typecheck, tests y build funcionando; tests de cobertura/críticos, permisos/RLS, versiones publicadas, drag&drop, confirmaciones y modo vivo; pruebas E2E mobile/desktop y PWA. Documentar cualquier limitación con precisión. No implementar WhatsApp ni ProPresenter en el MVP sin aprobación nueva (Google OAuth quedó aprobado el 11/11/2026; ver `docs/DECISIONS.md`).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
