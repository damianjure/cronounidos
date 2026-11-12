# E13 — Defectos y pulido (V2)

Objetivo: «los defectos de V1 ya identificados (D1–D5 y los de severidad 2 y 1) quedan corregidos o comprobados, con una prueba cada uno.» Sin migraciones.
Rama: `feat/v2-e13-pulido` (desde `docs/v2-etapas-12-21`). Entrega: `ask-on-risk`; push, PR y fusión los decide el propietario.
Corredor de pruebas: vitest (`npm test`); verificación: `npm run check`. Plan: `docs/V2-PLAN-ETAPAS-12-21.md` §4.

## Specs

- **S1 (D1)** «Fecha mínima en Buenos Aires, no en UTC. Reemplazar `new Date().toISOString().slice(0,10)` por una función común que calcule "hoy" en `America/Argentina/Buenos_Aires` (acta L1564).» Acta L1564: «entre las 21:00 y medianoche locales puede tomar el día siguiente».
- **S2 (D2)** «Antes de reintentar, consultar el estado real (como hace el editor en `src/lib/editor/recovery.ts`) y explicar el resultado (acta L2436).» Hecho cuando: «Si la respuesta se pierde pero la reunión quedó cancelada, la pantalla lo dice y no ofrece cancelar de nuevo ni culpa a otra persona.»
- **S3 (D3)** «"Falta cerrar la reunión" (`live-console.tsx:538`): el motivo está en un panel plegado.» (PENDIENTES L48; `STATUS.md:171`)
- **S4 (D4)** «Dos cuentas con el mismo nombre visible: distinguirlas al elegir.» Acta L2305: «el selector las mostró indistinguibles por nombre». En E13 solo Administración; «Ceder a…» va a E15 T9.
- **S5 (D5)** «Avisos breves (toasts) donde el acta los pide: "Borrador creado", "Canción agregada", "Disponibilidad actualizada", "Letra copiada", "Cambios publicados", solo tras éxito.» Acta L1841: «No mostrar éxito antes de confirmación»; L1850: autoguardado «sin toast por cada guardado». «Letra copiada» NO entra (E20 T9).
- **S6** «Nueva reunión: "Tipo", "Plantilla" y "Serie" con una sola opción y sin atajo para crear; sacar "Zona horaria".» (PENDIENTES L51; acta L1768: «no mostrar la leyenda "Hora de Buenos Aires" en el formulario»)
- **S7** «Editor: "Programas paralelos" aparece arriba del título y de las actividades; moverlo.» (L52)
- **S8** «Vivo antes de iniciar: el "10:00" enorme se lee como un reloj; achicar la hora planificada y destacar la real.» (L53)
- **S9** «"Cargando la agenda" queda en el árbol accesible tras cargar; comprobar con un lector de pantalla y corregir.» (L54)
- **S10** «Nombres "Mi…" y "Administración" repetido en Más; alta que pide el nombre dos veces; ícono de cuenta que cambia entre iniciales y genérico.» (L55). P8: «Inicio», «Mi equipo», «Mis datos», «Disponibilidad», «Feedback»; título «Equipo · <nombre>».
- **S11** Comprobar y tachar lo ya resuelto: texto de cierre del vivo (L56), `.button` sin variante (L57), Inicio (L58), `/calendario` «Hoy» (L59).
- **S12** Defectos de V1 reproducidos: «quién cierra» en tareas (acta L1562: «permite seleccionar una persona que "cierra" sin tildarla como asignada»), «Agregar puestos requeridos» (L1565: «dice "Agregar puestos requeridos", aunque el selector permite opcionales») y texto perdido al fallar (L1566: «varias acciones vuelven a una ruta con un error general en vez de devolver el estado completo del formulario»).

## Tasks

Todas las rutas son `inline` (Risk: none; sin ítem de riesgo alto, sin Writer trigger).

- [x] T1 · S1 · inline · `tests/today-buenos-aires.test.ts` · RED 9/11 → GREEN 11/11 · commit 29145a7
- [x] T2 · S2 · inline · `tests/cancel-meeting-recovery.test.ts` · RED 9/9 → GREEN · commit 475482f
- [x] T3 · S3 · inline · `tests/live-console-layout.test.ts` · RED 2/2 → GREEN · commit 561e138
- [x] T4 · S4 · inline · commit a81c88b
- [x] T5 · S5 · inline · commit a7d6711
- [x] T6 · S6 · inline · commit 625977b
- [x] T7 · S7 · inline · commit 38be4c0
- [x] T8 · S8 · inline · commit fa24263
- [~] T9 · S9 · inline · commit 41dca22 · guardia, ya pasaba (no RED); lector de pantalla pendiente (E14 T6)
- [x] T10 · S10 · inline · commits 518b40d, 5b920fe, 34b55a0
- [x] T11 · S11 · inline · commit 3acd6e7 · guardas ya en verde (no RED)
- [x] T12 · S12 · inline · commits 6257b0c, de6955f, 99bfbf3 · Puestos en el commit siguiente

## Log

- **L1 (12/11/2026, pedido original):** «Vas a construir la etapa E13 («Defectos y pulido») de Crono Unidos V2. [...] NO uses la carpeta principal del proyecto. [...] E13 no tiene migraciones. Si una tarea parece pedir una, frená y avisame. Colores solo en src/app/tokens.css. Datos de prueba ficticios. [...] «Letra copiada» NO entra en E13 (va con E20). D4 en «Ceder a…» del vivo exige migración y va a E15, no a E13. [...] No hagas push, PR ni merge.»
- L2 (12/11/2026): el propietario dio el OK para empezar con T1, T2 y T3.
- L3: el worktree no traía `node_modules`; se instala con `npm ci` en el worktree.
- L4: Mirror en Engram `odd/v2-e13-pulido/tasks` **pendiente**: no hay herramienta de Engram en esta sesión; este archivo es la copia vigente.
- L5 (T1): `argentinaDate` reutilizada en 7 pantallas (las 6 del plan + `cronograma/[id]`) y en `reportRange`. Las pantallas son componentes de servidor con base: la prueba comprueba la función a las 22:30 y 00:30 de Buenos Aires y que cada archivo use el helper (guardia de código), no renderiza cada pantalla.
- L6 (T2): `cancelMeeting` pasa de `redirect` a devolver resultado; nueva `readMeetingState` lee `meetings.status,version` por RLS (sin migración). Se ajustaron dos pruebas existentes (`schedule-page`: mocks; `destructive-actions`: regex del botón).
- L7 (T3): ya existía una nota visible con «todo finalizado» y sin `canLead` (`live-all-done-note`); faltaba el título con quién cierra y sacar `live-lead-note` de «Más acciones». Para quien sí puede cerrar el título sigue «Falta cerrar la reunión». Sin verificación visual: la nota queda sobre la barra de acciones y no se vio en navegador.
- L8 (T4): `nameCollisions` en `src/lib/account-labels.ts`; el correo se muestra solo en «Cuentas y permisos» cuando el nombre se repite. Las solicitudes pendientes ya mostraban el correo.
- L9 (T5): `FlashToast` (cliente) + marcador oculto `data-flash-toast`. «Cambios publicados.» ya existía: guardia de código en `tests/flash-toast.test.ts`. Los avisos viajan con `?ok=` o `?creada=1` tras un redirect de éxito.
- L10 (T6): los selectores sin opciones se ocultan; «Plantilla» vacía enlaza a `/cronograma/catalogos`. `createMeeting` usa Buenos Aires si el formulario no trae zona.
- L11 (T9): sin reproducción posible sin lector de pantalla; solo se guardó la estructura. No se tacha en PENDIENTES.
- L12 (T10): alta sin «Nombre visible» (`displayName` ya no se pide ni se envía; el perfil queda con «Nueva cuenta» hasta «Completá tus datos»). Avatar: sin `key={path}` en el shell y sin volver al ícono genérico ante un refresco fallido.
- L13 (T12): `saveAreaTask` y `addUnavailability` pasan a `(prev, form) => FormResult`; el motivo de «No disponible» de Puestos no se migró (`cronograma/[id]/puestos/actions.ts`).
- L15 (Puestos): `ActionForm` (cliente) envía a mano para que React no resetee el formulario; `staffPosition`, `replaceBlockPerson` y `justifyConflict` responden `FormResult`. `staffPosition` también la usa `cobertura/personas/page.tsx`, que pasó a `ActionForm` (toca un archivo fuera del plan de E13, sin conflicto con E12 según la sección 2).
- L14 (cierre): `npm run check` en verde. Pendiente: navegador, lector de pantalla y espejo en Engram.
- L16 (E2E, 12/11/2026): suite completa 124/20/10; las 10 fallas eran specs desactualizados (URL con `?creada=1`, «Inicio», zona horaria oculta); corregidos y `flows`, `ux-followup`, `ux-hardening` pasan 36/36. Suite completa no repetida.
