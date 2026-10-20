# Recorrido exploratorio UX — Crono US · 20/10/2026

**Solo revisión y pruebas locales de la fuente `a3335cd`. No se modificó la aplicación, ni se instaló una dependencia, ni se hizo push/despliegue.** Se aplicaron criterios de Impeccable (Operate, auditoría técnica y primer uso), consultas focalizadas UI/UX Pro Max y exploración con la CLI existente de Playwright.

## Resultado

- **99 observaciones de ruta/formato/tema sobre 30 rutas o variantes**, sin desbordes horizontales ni violaciones reportadas por axe en las etiquetas comprobadas. No son 99 tests E2E independientes ni una certificación WCAG.
- Sin `pageerror` ni HTTP de mismo origen >=400 en esos recorridos de rutas válidas. El 404 provocado para una reunión inexistente es esperado y muestra un mensaje español con regreso a la agenda.
- **Dos hallazgos verificados: P2 recuperación del catálogo y P3 destino de «Mi cuenta».** Una oportunidad adicional de primer uso, no un fallo funcional.
- Regresión autenticada completa de repetición: **35 aprobadas /1 combinación no aplicable**, 4,3 minutos, sin retries, exit 0. El runner reconstruyó la app antes de ejecutarlas. Incluye permisos de lector/integrante/responsable, publicado/borrador, cola/rollback, confirmaciones/conflictos/matriz, Storage, vivo con dos sesiones y feedback/scheduler. El timeout aislado de la pasada anterior no reapareció en esta corrida; no se promete ausencia futura de intermitencias. La evidencia histórica sigue en [cierre UX](UX-HARDENING-2026-10-20.md).

## Método y límites

Se usó `npx --no-install playwright cli`, disponible en Playwright **1.64.0**; no hizo falta instalar `@playwright/cli`. Chrome **155.0.8059.85**, desktop 1280×720 y emulación iPhone 13 en Chrome **390×664**. No es Safari ni un teléfono físico. Temas claro/oscuro, estados iniciales y luego datos ficticios. No se pretende el producto cartesiano de todos los estados, roles, dispositivos y temas.

Impeccable: revisión de jerarquía, affordances, feedback, coherencia y primer valor; detector sobre `src/` ejecutado (salida 2). Sus dos advertencias de borde lateral son las ya conocidas (`globals.css:266/923`): aviso y cobertura semántica, **no nuevos defectos ni orden de retirar indicadores**. No se ejecutó un `critique` dual independiente ni se atribuye esa metodología a esta revisión. Tampoco se inyectó un overlay Impeccable.

UI/UX Pro Max: búsquedas verificadas en `ux-guidelines.csv` para `back behavior navigation mobile`, `empty state first action` y `focus not obscured`. Se aplicaron Back Button, Empty States y Focus Not Obscured según contexto, sin sustituir el stack o los tokens. La regla de foco enhanced es AAA, no se presenta como requisito AA.

Axe: `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`. Lecturas de DOM/overflow, capturas y revisión visual de ejemplos de inicio, calendario, editor y detalles. No se midieron Lighthouse, CPU/red de producción, lectores de pantalla humanos o gestos/teclado virtual físicos. No se calcula una puntuación global engañosa para dimensiones no verificadas.

## Cobertura del recorrido

| Área | Evidencia / recorrido |
|---|---|
| Inicio y Más | Entrada aprobada, enlaces de navegación y destino de Mi cuenta. |
| Cronograma | Listado vacío y con reunión; alta de borrador, tres bloques, guardar, cancelar confirmación de publicación y publicar explícitamente. |
| Editor y consulta | Actividades y duración; equipo y canción asociados; consulta separada; popups mobile de equipo/canción, Atrás y retorno de foco. |
| Tipos/plantillas y contenidos | Carga de páginas y estados vacíos; catálogo de canciones con caso válido e inválido; Drive/Canva como referencias. No se aplicaron plantillas masivamente. |
| Personas/equipos | Alta de persona sin Auth/correo, equipo, rol e integrante; detalle y navegación de las tres vistas. |
| Calendario y matriz | Páginas iniciales y con reunión en el mes; no se confunde «sin puestos» con cobertura verde. Operaciones complejas se cubren aparte en la regresión autenticada. |
| Confirmaciones/feedback | Acceso y estados iniciales; respuestas, rechazos, privacidad y scheduler se verifican en la regresión, no se simulan por ver una pantalla vacía. |
| Administración | Acceso administrativo y formularios presentes; **sin enviar invitaciones ni correos** en la exploración. |
| Modo vivo | Inicio, avanzar, cierre protegido por casilla y estado final «Reunión cerrada»; actividad pendiente queda «No ejecutada». No se adelantó el reloj del scheduler en este recorrido. |
| Recursos privados | Subida PNG desde UI; descarga autorizada 307 a Storage local firmado, 200 y bytes idénticos. Anónimo: 307 al login, sin URL firmada. |
| Público/auth | El texto público visible de agenda/reunión no muestra los sentinelas de nota/persona/equipo/canción. Formularios de acceso/alta/recuperación y estados de sesión; sin alta ni recuperación válida que envíe email. Anónimo no entra a cronograma/admin/feedback admin. |
| Páginas auxiliares | Configuración, recuperación/actualización de clave sin sesión, pendiente y demos del editor/consulta. No se afirma recuperación con token real. |

## Hallazgos para la siguiente reparación

### [P2] El catálogo pierde entradas al rechazar un enlace

**Reproducción:** Contenidos → Agregar canciones → escribir título y artista → pegar `https://example.invalid/no-es-spotify` en Spotify → Agregar al catálogo.

**Resultado observado:** el servidor rechaza correctamente el proveedor inválido y vuelve a `?error=datos`, pero cierra la sección y elimina título, artista y URL. Solo aparece «Revisá los datos enviados», sin identificar el campo. Se confirmó reabriendo el formulario: título y artista vacíos.

**Impacto:** obliga a volver a cargar datos correctos por un único enlace incorrecto. No es aceptación de un enlace inseguro ni pérdida de una canción previamente guardada.

**Ubicación:** `src/app/(interno)/cronograma/contenidos/actions.ts:14–21` y formulario no controlado en `contenidos/page.tsx:40–44`. El contrato recuperable de la pasada anterior cubre Auth, Nueva reunión y Directorio; no estaba extendido a este catálogo.

**Recomendación:** `$impeccable harden`: devolver estado al formulario, conservar entradas, mantener sección abierta y asociar el error a Spotify/YouTube/URL. Conservar validación de proveedor, permisos y RLS. Agregar regresión antes del cambio.

![Catálogo después del error: los datos ingresados quedaron vacíos](qa/ux-exploration-2026-10-20/catalog-lost-values.png)

### [P3] «Mi cuenta» vuelve a pedir acceso con sesión vigente

**Reproducción:** iniciar sesión → Inicio → Mi cuenta. Abre `/ingresar`, título «Ingresar a mi cuenta» y campo de contraseña. Volver a `/inicio` funciona: la sesión nunca se perdió.

**Impacto:** el nombre promete información de cuenta, pero lleva a otro ingreso y genera duda sobre si se cerró la sesión. No es una falla de autenticación.

**Ubicación:** `src/components/shell.tsx:138` y `src/app/mas/page.tsx:42–44`.

**Recomendación:** `$impeccable clarify`: hacer coherentes etiqueta y destino según sesión. Reutilizar una ruta existente apropiada; no inventar una pantalla de perfil ni ampliar permisos para arreglar un enlace.

![Mi cuenta con sesión válida mostrando nuevamente el formulario de acceso](qa/ux-exploration-2026-10-20/account-signed-in-login.png)

### Oportunidad de primer uso — no bloqueante

Inicio presenta «La base ya está conectada» y un párrafo de funciones, con cinco enlaces equivalentes. Se puede continuar mediante Cronograma, pero no prioriza una primera acción. En mobile los accesos útiles requieren más desplazamiento que el estado de conexión y Cerrar sesión.

**Recomendación:** `$impeccable onboard`: texto operativo breve y una acción principal contextual («Preparar una reunión» para quien tenga permiso), seguida de accesos secundarios. No agregar tutorial obligatorio, métricas ficticias ni nuevas funciones. Validar con una persona que nunca haya usado la app: llegar a una primera reunión consultable sin explicaciones externas. Esto es una hipótesis de usabilidad, no una prueba con usuarios ya realizada.

Después de reparar los hallazgos: regresión específica, recorrido de primer uso y `$impeccable polish` como cierre, conservando identidad y flujos aprobados.

## Evidencia reproducible

[Resumen de las 99 observaciones](qa/ux-exploration-2026-10-20/route-checks.json). Contiene rutas, respuestas finales, overflow y violaciones de axe; sin cookies, claves, tokens o URLs firmadas. Las rutas que redirigen al login registran el destino final: un 200 del login no significa acceso al contenido protegido.

[Consulta mobile con equipo y canción](qa/ux-exploration-2026-10-20/block-with-team-song-mobile.png) · [cierre real local](qa/ux-exploration-2026-10-20/live-closed-desktop.png).

Los registros completos temporales quedan en `/tmp/crono-explore-evidence/`; regresión en `/tmp/crono-explore-auth-regression.log`. Son artefactos locales, no URLs compartibles ni evidencia de la Preview.

## Aislamiento y limpieza

Solo organización ficticia `crono-e2e` en Supabase localhost 54321/54322, guardada antes de usar credenciales. Una reunión con tres bloques, persona/equipo/rol/integrante, canción, dos referencias y PNG ficticio. Sin usuarios invitados ni datos reales. Limpieza con el teardown existente restringido al fixture; eliminado el blob y las entidades creadas. El fixture administrativo base del harness no se presenta como cuenta real.

Servidor temporal 3113 detenido; sesiones CLI terminadas y archivo temporal con contraseña QA eliminado. Artefactos CLI/pycache generados se retiraron del checkout. No se tocaron Docker/Bartolo, Supabase remoto, DNS, Vercel, Brevo ni Production. En la regresión se fuerza `FEEDBACK_EMAIL_ENABLED=false`.

**Aceptación pendiente:** Android/iPhone físicos, teclado/gestos/barra nativa/PWA, piloto Wi-Fi con líderes y revisión de Preview antes de promover las mejoras locales. Google y permisos reales de recursos externos mantienen sus gates previos. Los dos hallazgos nuevos están documentados, no reparados.

## Seguimiento autorizado

El propietario autorizó reparar ambos hallazgos y mejorar el primer uso. Implementación y verificación separadas en [UX-FOLLOWUP-2026-10-20.md](UX-FOLLOWUP-2026-10-20.md); este informe conserva el resultado histórico de la exploración, no prueba la reparación por sí solo.
