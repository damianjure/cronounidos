# UX mobile y consulta de reuniones — acuerdo del 18/10/2026

## Autorización y estado

El propietario autorizó comenzar la implementación después de revisar alternativas escritas y wireframes en el chat. Este documento conserva las elecciones aprobadas para no depender del contexto de una sesión. **El acuerdo se conserva como referencia; la implementación y la evidencia verificadas están al final del documento.** Production y los gates de STATUS permanecen sin cambios.

## 1. Consultar antes de editar — mobile y desktop

- Tocar el título o la tarjeta de una reunión abre su cronograma interno en **consulta**, sin obligar a abrir el editor ni enviar al usuario interno a la vista pública mínima.
- Mostrar estado y horarios; no mostrar campos editables, duración editable ni handles de movimiento durante consulta.
- Botón explícito Editar solo cuando la sesión tenga los permisos reales. La autorización del servidor sigue siendo obligatoria al abrir o guardar.
- Consultar la revisión publicada si existe, aunque haya otro borrador. Informar cambios pendientes solo a sesiones autorizadas a conocerlos. Antes de la primera publicación, consultar el borrador inicial solo con autorización de planificación; rotular Borrador · No publicado.
- La vista pública existente sigue mostrando solo actividad, hora y duración publicadas. No ampliar su DTO con notas, personas, canciones, equipos ni recursos.
- Modo en vivo permanece separado de la edición, con actividad actual, siguiente y tiempos. No confundir la consulta del plan con una ejecución iniciada ni fabricar tiempos reales.

## 2. Cronograma mobile

Lista compacta de actividades con horario, nombre y duración; resumen opcional de equipo o responsable cuando sea legible por la sesión.

```text
Cronograma                           ⋯
10:30  Prueba de sonido               ›
       Audio · 15 min
10:45  Bienvenida                     ›
       Sol Demo · 5 min
10:50  Alabanza                       ›
       Música · 20 min
[ + Agregar actividad ]                (solo editor)
```

### Consulta por niveles

- Tocar una actividad abre una tarjeta superpuesta **casi a pantalla completa**, con el cronograma apenas visible detrás; no expande ni desplaza las filas de la lista.
- Mostrar únicamente contenido cargado y autorizado: responsables, equipos, canciones ordenadas, mensajes, anuncios, notas, recursos y paralelas. No renderizar secciones opcionales vacías ni usar un catálogo global para suplir relaciones inexistentes.
- Tocar Equipo abre otro nivel con **personas designadas a esa actividad** y roles, no todos los integrantes generales del equipo.
- Canción, nota o recurso abren su detalle autorizado en otro nivel. Recursos de video conservan enlace HTTPS original; reproducción solo si el tipo, proveedor y política de seguridad lo permiten. No agregar iframes arbitrarios ni relajar CSP como atajo; ante incompatibilidad, enlace seguro.
- Gesto de volver / botón Atrás vuelve **un nivel** y conserva la posición del panel anterior. Cerrar vuelve al cronograma en su misma posición. Una sola tarjeta activa, sin apilar pequeños diálogos interactivos visibles.
- Considerar foco inicial/retorno, Escape, bloqueo de scroll de fondo y lector de pantalla. Verificar historial del navegador y cierre sin sacar involuntariamente al usuario de la reunión. El gesto físico queda sujeto a QA iOS/Android, no solo emulación.

### Edición separada

- Editar actividad es una acción explícita dentro del detalle, visible según permisos; abre formulario separado.
- Guardar retorna al detalle actualizado; cancelar o abandonar con cambios sin guardar exige confirmar descarte. Una persistencia fallida no se presenta como éxito.
- Nombre, duración y relaciones principales antes; **Opciones avanzadas al final**, también después de las paralelas.
- Agregar actividad al final de la lista; elegir tipo configurable y completar datos, sin eliminar tipos personalizados.
- Acciones secundarias Duplicar/Eliminar en menú ⋯. Eliminar requiere confirmación. No implementar duplicación como pérdida de relaciones/confirmaciones fuera de los contratos actuales.

### Movimiento solo en editor

- Siempre disponible desde **handle específico ⠿**, nunca desde el resto de la fila. Deslizar sobre el cuerpo desplaza la lista; tocar el cuerpo consulta el detalle.
- Mobile: sin flechas visibles permanentes de subir/bajar; desktop conserva handle y flechas.
- No retirar la accesibilidad exigida por PRD/AGENTS: conservar teclado/anuncios del handle y resolver una alternativa a arrastre para tecnología asistiva sin sumar controles permanentes. Ocultar flechas no debe dejar un flujo exclusivamente gestual.
- Targets táctiles amplios, previsualización de destino, reduced-motion, recálculo inmediato, cola durante persistencia, versión y rollback existentes. No cambiar estos contratos por el rediseño.

## 3. Personas y equipos mobile

Elecciones aprobadas: **B → B1 → B → A**.

- **Equipos primero**, con acceso a Personas y sin cambiar la navegación global Inicio/Cronograma/Calendario/Más.
- Equipos: búsqueda y tarjetas compactas con nombre/conteos visibles autorizados.
- Abrir un equipo lleva a su detalle con pestañas **Integrantes / Roles**; acciones de gestión en ⋯ según permisos.
- Agregar integrante abre **pantalla completa con selección múltiple** entre personas existentes. Mostrar personas ya vinculadas; no duplicar pertenencias. No crear Auth, aprobar cuentas, invitar ni enviar correos automáticamente.
- Tocar una persona abre **ficha resumida de consulta** con equipos y estado del directorio. Botón Editar separado, solo autorizado; no formulario editable por defecto.
- Persona activa no significa cuenta aprobada ni presencia online. Equipo/rol funcional no equivale a permisos de app. No inventar un rol permanente por persona cuando el modelo lo asigna en una reunión.
- Invitaciones y accesos siguen siendo administrativos; no ampliar lectura de correos ni estados de cuenta a otros roles.

## 4. Orden de implementación y aceptación

1. **Consulta interna primero**, enlaces de entrada desde cronograma/calendario y edición explícita, en ambos formatos. Probar publicado distinto del borrador, borrador inicial, no autorizado, otra organización, cancelación/finalización y proyección pública sin datos privados.
2. Detalles mobile por niveles y edición separada; notas/equipos/catálogos/recursos con DTO permitido. Probar foco, Atrás/cierre, restauración de scroll, enlaces seguros, teclado y ausencia de secciones vacías.
3. Editor mobile compacto, alta, menú secundario y handle exclusivo. Conservar regresiones de persistencia, cola, concurrencia, rollback, publicación y alternativas accesibles.
4. Directorio mobile equipos primero, pestañas, ficha y alta múltiple; permisos servidor/RLS y fallos sin éxito ficticio. No hacer un rediseño desktop del directorio por extensión tácita.
5. Verificación: lint, tipos, unitarias/integración/RLS, build y E2E autenticadas desktop/mobile. Inspección visual claro/oscuro y preview Mobile de desktop. Documentar pruebas fallidas y límites; QA física PWA y multirol remota siguen siendo gates distintos.

Entregas pequeñas y verificables; registrar cada avance real en STATUS. No anunciar todo el rediseño terminado por aprobar una primera etapa. No requiere por sí mismo nuevos secretos, dominio, proveedor ni cambios de Production. Cualquier necesidad de migración se evalúa con el modelo y políticas actuales, no ampliando acceso para evitar un permiso denegado.

## 5. Implementación y verificación — 18/10/2026

Implementación local en verificación: consulta interna autorizada y enlaces de entrada; paneles por niveles con foco, scroll, Escape e historial del navegador; edición separada, selector compartido y menú de acciones; directorio mobile por equipos, pestañas y selección múltiple. El alta múltiple usa una sola inserción transaccional bajo RLS, valida 1–100 UUIDs únicos y personas activas/visibles; no modifica Auth ni envía invitaciones.

- La consulta no usa `get_editor_snapshot`, `get_block_staffing` ni un cliente privilegiado: selecciona una revisión y relaciones con el cliente de sesión, filtros de organización y RLS en cada tabla. Campos privados inaccesibles no se envían al cliente, ni siquiera ocultos en el HTML/RSC. Las asignaciones solo aparecen cuando las políticas existentes permiten sus vínculos e identidades; no se amplían grants para rellenar una tarjeta.
- Los recursos conservan enlaces HTTPS sin credenciales o la ruta de descarga privada autenticada. **No se agregó reproducción embebida de video** ni iframes externos: exigiría una integración/allowlist compatible con CSP. No se declara playback implementado por mostrar un enlace.
- La alternativa a arrastre sigue disponible a teclado/lector de pantalla; las flechas no se muestran permanentemente en mobile y se revelan al recibir foco. Desktop las conserva visibles. Las pruebas de botones ahora enfocan el control antes de activarlo; no se retiraron los escenarios de cola/rollback ni los de drag táctil.
- Editar desde consulta selecciona la actividad por su `clientKey`. En mobile se ofrece la acción explícita para abrir la actividad seleccionada; todavía no se autoabre un formulario al hidratar la página. El modo vivo ya existente sigue separado, sin cambios de transiciones ni relojes.
- QA física, multiequipo remota, navegadores iOS/Android reales, gestos del sistema y accesibilidad manual siguen pendientes. No se sustituye esa evidencia por Chrome emulado.

### Evidencia y revisión

Lint/tipos/build y 251 tests aprobados; Chrome base 46 aprobados / 10 combinaciones no aplicables (9 casos desktop existentes y un recorrido solo mobile). Incluye dos recorridos de consulta compartidos, descarte/guardado mobile y claro/oscuro/preview Mobile con axe. Capturas locales revisadas; no son una sesión remota ni una instalación PWA física.

Primera autenticada: 25 aprobadas, 2 fallidas y 1 combinación solo mobile no aplicable en desktop. Se corrigió el retorno de alta de personas (`view=personas` explícito en vez de depender de la vista por defecto) y la espera del helper por uno de los dos controles de alta realmente disponibles, sin aumentar timeouts ni retirar aserciones. Segunda pasada completa en curso; resultado final en STATUS.

Revisión manual de React/seguridad: listeners con cleanup, native dialog y retorno de foco, contenido como texto React (sin HTML arbitrario), enlaces validados, historial solo con marca/profundidad sin notas, sin caché compartida entre usuarios, acciones reautorizadas y RLS conservada. No se afirma revisión independiente por otro agente.

Logs: `/tmp/crono-mobile-checkfinal.log`, `/tmp/crono-mobile-base.log` (primera base), `/tmp/crono-mobile-final-e2e.log` (base final), `/tmp/crono-mobile-auth.log` (primeras fallas), `/tmp/crono-mobile-auth-final.log` (segunda completa). Artefactos autenticados quedan locales; no subir traces con sesiones efímeras. Un test aislado del nuevo validador de lote falló antes de extraerlo y pasó después (`/tmp/crono-mobile-bulk-red.log`).

Segunda autenticada: 26 aprobadas / 1 fallida / 1 no aplicable. El helper de integrantes y el retorno de Personas ya pasaron. La navegación a Roles usaba otra consulta instantánea `isVisible()` inmediatamente después de seguir el enlace, y elegía la rama desktop antes de que se montara el equipo mobile. Se sustituyó por el recorrido conocido del proyecto mobile con `click()` autoesperado en la pestaña, sin omitir el alta ni ampliar timeouts. Tercera suite completa en curso. Ajuste posterior solo de concordancia singular/plural revalidado con check completo y 46 E2E base.

Cobertura configurada: 98,88% líneas / 93,96% ramas en los mismos módulos críticos seleccionados; no es cobertura integral del nuevo frontend ni de todas las consultas. Audit de dependencias runtime: 0 vulnerabilidades, sin cambios de dependencias ni lockfile.

Tercera autenticada: 26 aprobadas / 1 fallida / 1 no aplicable. Esta vez el rol se creó, pero quedó oculto porque la respuesta del formulario reiniciaba la pestaña a Integrantes: un defecto real de retorno, no una aserción descartable. `done()` conserva ahora `section=roles` para operaciones de roles de equipo y `TeamPanels` inicializa/reinicia su pestaña desde ese estado validado. Se conserva la exigencia de ver el rol recién creado. Cuarta verificación completa en curso. El primer build del ajuste detectó un literal de pestaña inferido como string; se tipó la lista con `as const` y se repitieron tipos/build antes del navegador.

### Cierre local verificado

Fuente `dacaf34` (consulta en `ec0ce05`): lint/typecheck/build y **251 tests / 23 suites** aprobados; Chrome base **46/46** y autenticados **27/27**, incluyendo el retorno a Roles después de crear un rol, alta múltiple, consulta como admin/lector sin notas, separación publicado/borrador, regresiones de cola/rollback, Storage, confirmaciones, vivo y feedback. Las 10 combinaciones base y 1 autenticada marcadas no aplicables son recorridos específicos del otro formato; no se retiró ninguna regresión anterior. Cuarta suite completa, ahora verde, sin retries locales. Los intentos fallidos anteriores se conservan como evidencia.

Logs finales: `/tmp/crono-mobile-verified-check.log`, `/tmp/crono-mobile-verified-base.log`, `/tmp/crono-mobile-auth-verified.log`; capturas/reportes en `/tmp/crono-mobile-verified-base-results/` y `/tmp/crono-mobile-auth-verified-results/`. El primer intento del build del retorno a Roles falló por el literal TypeScript y se corrigió antes de esta pasada. No hay nuevas migraciones ni configuración de entorno requerida para estas pantallas. CI/Preview se verifican por separado después del push; no sustituir los gates de Production de STATUS por estos resultados locales.


### Entrega en GitHub y Preview verificada

Commits funcionales `ec0ce05` y `dacaf34`, documentación `c97f7cd`, pusheados a `codex/sprint-2-editor`. **CI 39126610701: success** en `foundation` y `authenticated-local`, incluyendo las 251 pruebas y 73 E2E; sin relajar escenarios para resolver los fallos anteriores. Persisten avisos de infraestructura de actions v4/Node 20 forzado a 24 y próxima migración de ubuntu-latest, no fallos del producto.

Preview **Ready**, deployment `dpl_38f1eNRFhk9AnzXMcs5j3pHgCyxC`, fuente `c97f7cd`, funciones `gru1`; alias estable de rama. HTTP remoto con autenticación de Vercel CLI y sin sesión de aplicación: manifest 200, `/demo/cronograma` 200, consulta de la reunión DEMO sin sesión 307. No se escribió contenido remoto ni se usó una sesión administrativa para simular una prueba multirol. Capturas/axe son locales/CI, no una revisión de la Preview autenticada. Sin cambios de secretos, DNS, SMTP, migraciones ni activación de Production. La documentación posterior no modifica el código probado.

## Ajustes de interacción — 20/10/2026

Al abrir Agregar bloque o cambiar de paso, el foco móvil va a Cancelar, no a texto; no hay autofocus nativo. Al volver del selector se conserva un destino de foco; desktop usa búsqueda/nombre. Validación tras enviar sí enfoca el primer campo inválido, porque es una corrección intencional. Formularios conservan texto y contexto ante errores; inputs/botón se deshabilitan durante envío. Estado/orden/equipo del directorio se recuperan de URL; búsqueda nominal solo en pestaña por organización/cuenta/vista y se limpia al salir. [Contrato y pruebas](archivo/UX-HARDENING-2026-10-20.md). Comportamiento del teclado físico iOS/Android sigue pendiente de aceptación, no simulado por un viewport estrecho.

### Ajuste de preferencias e instalación — 20/10/2026

El cambio Desktop/Mobile vive solo en Configuración desde computadora; móvil real/tablet táctil/standalone no lo ofrecen. Preferencia local por navegador/prefijo, sin modificar datos. Instalar app muestra guía por plataforma con cierre/Escape y foco; prompt nativo solo tras confirmación explícita. Donde no exista, pasos manuales (Safari iPhone/iPad, Android o desktop). Simular eventos no cierra aceptación física PWA. Barra gráfica de navegación sin texto visible, movimiento reducido sin animación espacial; no altera la consulta/edición ni el handle exclusivo.


## Contactos del directorio — 20/10/2026

El detalle de persona contiene contactos autorizados y, solo para administración/planificación, Editar contacto. Correo/teléfono opcionales; etiquetas estables, ayuda/error separados, estado de guardado y recuperación de valores. No se agregan gestos ni pantallas de Auth. E2E móvil local aprobado; comprobación Preview remota desktop, no instalación física. [Contrato](CONTACTOS-DIRECTORIO.md).


## Evolución aprobada — checkpoint local 21/10/2026

Dirección de alta unificada aprobada. T1 Editor/contactos separado y T2 funciones habituales normalizadas implementados **solo localmente**; [contrato Editor](producto/EDITOR-CONTACTOS-2026-10-21.md), [funciones y pruebas](producto/FUNCIONES-EQUIPO-2026-10-21.md). Editor puede elegir responsables existentes dentro del cronograma, no administrar directorio/contactos/cuentas/permisos; los grants anteriores no se revocan al aprobar otro preset. Planificador conserva contactos vía `manage_contacts`; responsable mantiene lectura de su equipo.

Alta unificada, selector múltiple, invitación recuperable y resto de mejoras visuales aún pendientes; no hay nueva UI de funciones ni cambio de tokens. Ver `STATUS.md` para el cierre local 385 tests/41 suites y 127 E2E aplicables. Tres migraciones locales, ninguna compartida/remota; Production intacta y aceptación física PWA/piloto pendiente.

## 6. Editor mobile compacto — 21/10/2026

Aplicado sobre el layout móvil real (`useMobileLayout`), sin cambiar desktop:

- Cabecera: título, `fecha · inicio–fin · duración` en una línea (`editorHeadingSummary`), chip con estado de edición y texto de publicación separado.
- Las actividades son lo primero después de la cabecera; aviso demo y «Datos de la reunión» van debajo de la lista, también en orden DOM (foco y lector siguen el orden visual).
- Duración: sigue siendo input numérico inline (misma fila, unidad «min» dentro del campo) para conservar guardado inmediato y rollback; no se convirtió en chip que abra otro nivel.
- Barra fija `Acciones del cronograma` sobre la navegación inferior: ⋯ (Más acciones, abre hacia arriba y se cierra al elegir), Guardar (nombre accesible «Guardar borrador»), Publicar/Simular (nombres accesibles completos). Publicar conserva la confirmación.
- Flechas accesibles al enfocar: superpuestas dentro de la fila, sin desplazar el contenido inferior.

Suite autenticada (47 aprobadas /1 no aplicable) y prefijo `/crono` (8/8) verificados con Supabase local. Pendiente: QA física iOS/Android.

