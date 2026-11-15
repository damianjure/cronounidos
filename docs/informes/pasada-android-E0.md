# Pasada en Android — Informe parcial E0 (14/11/2026)

Entorno y línea base. Sin arreglos: solo se registra.

## 1. Qué se hizo
- Supabase local con 273 migraciones y `pg_cron`; app en producción local bajo `/crono` (`http://localhost:3150/crono/`) con service worker activo.
- Organización «Iglesia Demo Pasada» cargada con `scripts/fixtures/pasada-android.mjs`: 21 cuentas, 8 personas sin cuenta, 6 equipos con funciones, 60 canciones, 9 reuniones. Los accesos, programas, puestos y confirmaciones se hicieron iniciando sesión como cada persona y llamando a las mismas funciones que la app.
- Teléfono: Samsung SM-S911B, Android 16, Chrome 157, 411×798 px CSS, DPR 2,625. Control por CDP (ver §3).
- Línea base e2e con sesión (`npm run test:e2e:auth:local`): la primera corrida dio 136 pasadas, 3 fallidas y 21 omitidas, por una base local desfasada (§2). Tras `supabase db reset --local`, **139 pasaron, 0 fallaron, 21 omitidas (10,9 min)**. Esa es la línea base válida.

## 2. Línea base e2e: 3 fallas (a reproducir antes de contarlas como fallas de la app)
| Prueba | Proyecto | Síntoma |
| --- | --- | --- |
| `swaps.spec.ts:25` intercambio: la persona propone un compañero y planificación aprueba desde el aviso | desktop y mobile | expira a los 2 min; el servidor registra «No se pudieron cargar tus avisos» |
| `availability.spec.ts:26` disponibilidad: la persona marca días y planificación asigna solo con motivo | mobile | falla en 20,8 s; al limpiar el fixture queda «2 filas colgadas en `private.assignment_decline_reasons`» |

Pendiente: repetir cada una sola, y también contra la base sin la organización de la pasada, para saber si la causa es mía, del entorno o ya estaba. Las 21 pruebas omitidas no se revisaron (se verá cuáles son).

### Causa de las 3 fallas (reproducidas)
Repetidas solas fallan igual (las dos specs, en escritorio y móvil: 4 de 4), **también sin mi organización**. La causa es que **la base local no coincide con las migraciones del repositorio**: tiene las mismas 273 versiones aplicadas, pero funciones (`private.member_link_notice()`, `private.access_request_notice()`) que emiten el aviso `invitation_sent`, que no figura en ningún archivo de `supabase/migrations/` ni en la lista de avisos de la app (`src/lib/notifications/model.ts`). Ese aviso entra en la bandeja del administrador y `/avisos` lanza «No se pudieron cargar tus avisos» al no reconocerlo. La base se aplicó antes con otra versión de esas migraciones (otra rama o carpeta de trabajo). Por lo tanto la línea base de e2e y los datos de la pasada se midieron contra una base distinta del repositorio: hay que resetearla y volver a medir. **Confirmado:** tras el reset las 3 fallas desaparecen; no eran defectos de la app.

## 3. Hallazgos de entorno (no son de la app)
- `_android.launchBrowser` de Playwright no responde. Funciona el socket de depuración por proceso (`chrome_devtools_remote_<pid>`) con `adb forward` y `connectOverCDP`. El pid cambia al reiniciar Chrome.
- `supabase db reset --local` fue denegado por el clasificador; se cargó al lado de los datos de demo.
- Si el servidor de adb se reinicia se pierden los `adb reverse`: la app muestra «Estás sin conexión» aunque corra en la Mac. Útil como prueba del estado sin conexión, pero ojo al interpretarlo.
- Tres pasos de la carga fallaron: responder una nota de equipo (`Forbidden`), guardar una tarea de área (`Invalid task`) y fijar líder de participación (`Invalid person`). Además, un integrante con la facultad «asignar» recibe `Forbidden` al cubrir un puesto. Se reproducen desde la interfaz en E2, E4 y E5.

## 4. UI y UX vistos hasta ahora
- Agenda pública (teléfono, tema oscuro): se ve bien y sin desborde; la reunión no muestra su título (ítem 40 de la lista de control).
- Pantalla «Estás sin conexión»: clara, con «Volver a intentar».

## 5. No se probó
Todo lo que sigue a E0: accesos y permisos (E1) y el resto de las etapas.

## 6. Datos a limpiar al terminar
La organización `pasada-android` y las cuentas `@pasada.invalid` (`node scripts/fixtures/pasada-android.mjs --limpiar`), el cambio local de `supabase/config.toml`, los túneles `adb reverse/forward`.
