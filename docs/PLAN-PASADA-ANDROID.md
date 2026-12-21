# Plan: pasada completa de la app en un Android conectado a la Mac

> **Estado al 21/12/2026: reemplazado, no seguir.** Lo sustituyó [PLAN-PASADA-ANDROID-2.md](PLAN-PASADA-ANDROID-2.md) y, después, [PLAN-REVISION-FINAL.md](PLAN-REVISION-FINAL.md) (corrido entero el 09/12/2026). Las 13 etapas de abajo y su «en pausa hasta E0» no se retoman; el documento queda como antecedente del método.

**Creado:** 14/11/2026. **Revisado:** 14/11/2026, tras la revisión del contradictor (`cortex-adversarial-tester`; ver §10). **Estado:** aprobado el 14/11/2026, en pausa hasta E0. **Dónde se corre:** solo en la Mac, contra el Supabase local, con datos ficticios. Nada de producción.

**Objetivo:** recorrer toda la app en un teléfono real como la usaría la iglesia un domingo, con una organización de prueba completa (personas, equipos, roles, canciones, programas armados), y terminar con un informe de qué funciona, qué no, qué mejorar y qué dejar como está, incluida la experiencia de uso (UX).

---

## 1. Cómo se conecta el teléfono

| Pieza | Cómo |
| --- | --- |
| App | Build de producción local (`next build` + `next start`), no el modo desarrollo: así se prueban el service worker, la caché sin red, la CSP y la velocidad reales. |
| Ruta | **Bajo `/crono`** (`NEXT_PUBLIC_BASE_PATH=/crono`), igual que producción (`unidos.digital/crono`): la sesión, el service worker y el manifiesto quedan limitados a esa ruta y hay que probarlo así. Para eso el Supabase local tiene que aceptar redirecciones a `http://localhost:<puerto>/crono/...`; hoy `supabase/config.toml` solo permite la raíz de `localhost:3000`. Se ajusta antes de E0 (solo afecta al stack local). |
| Base | El Supabase local (Colima), con una organización de prueba propia (`org_id` aparte de las de E2E y demos). |
| Teléfono → Mac | Cable USB y `adb reverse` de los puertos de la app, de Supabase y de Inbucket (correos locales): el teléfono abre `http://localhost:…` como si la app estuviera en él. |
| Control desde la Mac | Chrome de Android con depuración remota. Lo manejo con Playwright (`_android`, experimental) para navegar, tocar, escribir, leer la página, la consola y la red, y sacar capturas. Plan B si `_android` falla: `adb forward` del socket de DevTools y conexión por CDP. |
| Evidencia | Capturas de la página (CDP), capturas de pantalla completa (`adb exec-out screencap`) cuando importan la barra del sistema o el teclado, y videos cortos (`adb shell screenrecord`) para gestos. |
| Navegador | **Chrome para todo** (decidido 14/11/2026). Sin pasada en Brave. |
| Segunda persona | El navegador de la Mac **con vista de celular emulada** (no la de escritorio), que manejo yo, para lo que necesita dos personas a la vez (vivo, confirmaciones, invitaciones, intercambios). No hay segundo teléfono. |
| iPad | Se usa para la etapa **E12 · Safari en iPad** (abajo), no como segunda persona: las pruebas automáticas emulan un iPhone pero con el motor de Chrome (`playwright.config.ts:34`), así que Safari (WebKit) nunca se probó. El iPad no se puede manejar desde Playwright: lo usás vos con el dedo, con la app abierta por la red local de la Mac, y yo te guío y reviso tus capturas (o el Inspector web de Safari en la Mac, con el iPad por cable). **A resolver antes de E12:** el iPad no tiene `adb reverse`, así que entra por la IP de la Mac en la red local, y por `http` en esa IP Safari no registra el service worker ni deja instalar; hace falta servir la app y Supabase por `https` en la red local (certificado local de confianza) o dejar fuera de E12 la instalación y el modo sin red. |

### Cómo se corta la red de verdad

Con `adb reverse` el tráfico a `localhost` va por el cable, no por la radio: **el modo avión no corta la app** (y daría un estado mixto que nunca pasa en la vida real). Para «sin red» se usa una de estas, según la prueba:

- **Corte total:** `adb reverse --remove-all` (o desenchufar el cable), y se restablece después.
- **Red lenta o caída solo en la pestaña:** emulación de red por CDP.
- **Celular en segundo plano:** bloquear la pantalla o cambiar de app durante el vivo (el latido del control se frena; es el caso típico de un domingo).

### Lo que vas a tener que hacer vos con el dedo

- **Una sola vez:** activar «Opciones de desarrollador» y «Depuración USB», aceptar el aviso de la huella RSA al enchufar, y en Chrome activar `chrome://flags` → «Enable command line on non-rooted devices».
- **En las pruebas:** instalar la app en la pantalla de inicio, desenchufar y volver a enchufar el cable (corte total), bloquear la pantalla o cambiar de app en el vivo, los gestos que la automatización no reproduce igual (arrastrar con el dedo, deslizar para borrar, mantener presionado, rotar), el tamaño de letra del sistema y TalkBack en tres pantallas. Te aviso en cada momento qué tocar.

### Preparación del entorno local (antes de E0)

- **Redirecciones de Auth** para `/crono` (arriba).
- **Límites de Auth para la pasada:** hoy son 2 correos por hora y 30 ingresos cada 5 minutos desde la misma IP (`config.toml`), y todo sale de la Mac. Se suben solo en el stack local durante la pasada, para que un límite no se confunda con una falla.
- **Sesión de 1 hora** (`jwt_expiry = 3600`): se deja así a propósito y se anota si vence a mitad de una prueba y cómo lo maneja la app.
- **Correos:** se leen en Inbucket (el buzón local), que también se abre en el teléfono por el reverse.
- **Trabajos programados (pg_cron):** recordatorios de asignación (diario, 09:00 de Buenos Aires), recordatorios de tareas (cada 15 min), vencimiento de avisos (cada hora) y despacho de feedback (cada minuto). Para cada trabajo, **una vez**: se acorta su horario a cada 2 minutos solo en el stack local (`cron.alter_job`, sin migración), se espera una vuelta y se comprueba que el aviso llega al teléfono; así se prueba el disparo real por el programador, sin sesión de usuario. En esa misma prueba se dejan correr dos o tres vueltas para ver que no repite el aviso. Después se restablece el horario original y el resto de las pruebas de esa etapa llaman a la misma función a mano para no esperar. Los datos se arman para que haya algo «vencido» en ese momento (reunión de mañana, tarea por vencer, aviso cerrado hace más de 48 h).
- **Reloj:** antes de cada etapa se comprueba la hora del teléfono, de la Mac y de la VM de Colima (se desfasa después de suspender la Mac) contra Buenos Aires.

---

## 2. La organización de prueba («Iglesia Demo Pasada»)

Se carga con un script nuevo, `scripts/fixtures/pasada-android.mjs`, que aborta si no apunta al Supabase local (igual que `local-roles.mjs`). Correos `@pasada.invalid`; contraseñas al azar en un archivo con permisos 600 fuera del repositorio.

- **Dos formas de cargar, a propósito:** la base (cuentas, equipos, canciones, reuniones) se carga por script para ganar tiempo; pero **al menos un Responsable, un Integrante y una persona nueva entran por el camino real** de la app (invitar → oferta → aceptar; alta en Personas) durante E1 y E2, porque el script se saltea las validaciones de los formularios y el editor de accesos de Administración sube niveles sin oferta.
- **Reinicio por etapa:** el script borra y vuelve a crear solo esta organización.
- **Fechas relativas:** todo lo que depende de la hora (la reunión de hoy, avisos que vencen a las 48 h, enlaces que vencen a los 30 días, cesión de 2 minutos) se genera **al empezar cada etapa** que lo usa, no al principio de la pasada.

### Personas y accesos (un representante por tipo, sin repetir)

| Cuenta | Acceso | Para qué está |
| --- | --- | --- |
| Admin | Administración | Configuración, accesos, historial. Comprobar que **no** lee notas con menciones ajenas. |
| Pastor | Pastor (solo) | Lectura del borrador y del predicador oculto. |
| Pastor + Integrante de Música | Pastor combinado | Que una cosa no amplíe la otra. |
| Resp. Programa | Responsable de Programa | Arma, publica, opera el vivo, crea equipos. |
| Int. Programa | Integrante de Programa, sin facultades | Planifica, no asigna ni controla el vivo. |
| Int. Programa + vivo | Integrante de Programa con facultad de vivo | Inicia y cierra **solo si está confirmado**; se prueba confirmado y sin confirmar. |
| Suplente del vivo | Persona designada como suplente | Ofrecimiento del control. |
| Resp. Sonido con facultad de vivo | Responsable de otro equipo | Recibe una cesión pero no puede tomar el control directo. |
| Resp. Música | Responsable de Música | Biblioteca, repertorio, su equipo, ensayos. |
| Int. Música | Integrante de Música | Lo que ve un músico. |
| Int. Música con facultades | Integrante con «asignar» y «confirmar» | Facultades individuales. |
| Resp. Multimedia, Resp. Transmisión, Resp. Sonido Stream | Responsable de cada equipo | Solo lo propio del área (letras, material, lectura de canciones). |
| Int. de dos equipos | Integrante de Multimedia y de Sonido | Que lo de un equipo no valga en el otro. |
| Invitador que pierde el permiso | Responsable que invita y luego deja de serlo | El canje se vuelve a evaluar: la invitación no debe entrar. |
| Pendiente, Invitado, Suspendida, Eliminada | Estados de cuenta | Qué ve y qué no cada estado. |
| Persona sin cuenta (×8) | Solo en el directorio | Asignaciones y «No se avisará a nadie». |
| Anónimo | Sin sesión | Agenda pública y «ahora». |

Unas 22 cuentas y 8 personas sin cuenta. Dos «Juan Pérez» a propósito.

### Equipos

Los seis base (Programa, Música, Multimedia, Sonido, Transmisión, Sonido Stream), con funciones/puestos cargados, un equipo creado por Programa y uno vacío.

### Canciones (60, para que haya página 2)

Combinaciones que cubren cada caso una vez: con y sin Spotify, YouTube, enlace de letra/acordes, letra cargada, BPM y tono; etiqueta Música, Coro o ambas; una inactiva; tildes y títulos parecidos («Cuán grande es Él» / «Cuan grande»); una letra en el máximo (20 000 caracteres).

### Programas

| Reunión | Qué tiene | Para probar |
| --- | --- | --- |
| Domingo completo (publicado) | Encabezados y secciones, subbloques, alabanza con 5 canciones con tono, predicación con predicador oculto, ofrenda, anuncios, tiempo libre, notas por equipo, todos los puestos (confirmados, pendientes, rechazados), programa paralelo (niños). | El caso normal de punta a punta. |
| Encuentro: día 1 y día 2 (dos reuniones) | Unas 25 actividades cada una, títulos y nombres largos, 660 min, paralelas. Son dos reuniones de un día: los eventos de varias jornadas están diferidos (`DECISIONS.md:722`) y no se prueban. | Desbordes y listas largas (tu captura). |
| Reunión al límite | 200 actividades, una de 1440 min. | Límites del editor y de la copia sin red. |
| Domingo con cambios sin publicar | Versión publicada + borrador distinto. | «Qué cambia». |
| Reunión de hoy | Publicada, empieza en minutos (se genera al empezar E7). | El vivo. |
| Reunión pasada | Finalizada. | Feedback, observaciones, resumen. |
| Ensayo de Música, serie semanal desde plantilla, reunión cancelada | — | Ensayos, series y estados. |

Más: disponibilidad con cruces, tareas (una vencida), un intercambio pendiente, un pedido entre equipos, material de Multimedia y avisos.

---

## 3. Cómo se evita repetir pruebas

- **Una prueba por clase, no por persona.** Cada «puede / no puede» se prueba una vez, con un representante. Excepción: cuando el comportamiento depende del estado de esa persona en esa reunión (confirmada o no, suplente, suspendida a mitad del vivo); ahí cada estado es una clase propia.
- **No repetir lo que ya cubren las pruebas automáticas.** Antes de cada etapa se cruzan los 25 specs de `tests/e2e-auth/` (vivo, invitaciones, predicador oculto, accesos denegados, intercambios…), que corren en un iPhone emulado. En el teléfono solo se repite lo que el emulador no puede probar: gestos, teclado real, red, segundo plano, instalación, aspecto y UX. Los specs escritos y nunca corridos se corren en E0.
- **Matriz rol × acción**, solo en las celdas donde algo cambia. Cada «no puede» se prueba en tres niveles (§5).
- **Dar y sacar permisos:** dar → efecto → sacar → efecto, sin cerrar sesión y después de recargar. Las demoras ya documentadas (el control del vivo se pierde a los 30 s, no al instante) cuentan como «Conocido».
- **Lo transversal se automatiza:** axe y la búsqueda de desbordes horizontales corren con un script sobre todas las rutas, una vez por clase de rol que cambia la pantalla, no a mano.
- **Dos personas a la vez** solo donde la interacción es el punto: vivo, confirmaciones, invitaciones, intercambios.

---

## 4. Etapas

Cada etapa es una sesión de 1 a 2 horas con un objetivo («carta») y su informe parcial.

| Etapa | Qué cubre | Rutas principales |
| --- | --- | --- |
| **E0 · Montaje y línea base** | Preparación del entorno (§1), conectar el teléfono, build bajo `/crono`, carga de datos, ingresar, primera captura; correr una vez los E2E autenticados (incluidos los nunca corridos) como línea base. | `/ingresar`, `/inicio` |
| **E1 · Cuentas e ingreso** | Registro, ingresar, recuperar y cambiar clave (correo en Inbucket), completar perfil, cuenta pendiente, unirse por enlace, ofertas de invitación (aceptar, rechazar, invitador que perdió el permiso), «Primeros pasos», sesión vencida, salir. «Entrar con Google» no se prueba (no hay proveedor local). | `/registro`, `/recuperar`, `/actualizar-clave`, `/cambiar-clave`, `/completar-perfil`, `/pendiente`, `/unirse`, `/confirmar-enlace`, `/auth/callback`, `/auth/confirm`, `/salida` |
| **E2 · Personas, equipos y accesos** | Alta de personas y duplicados, invitar por el camino real, dar/sacar niveles y facultades, Pastor combinable, sucesión de Responsable, retirar integrante, suspender, reactivar y eliminar, historial de facultades. Matriz rol × acción. | `/personas`, `/administracion`, `/administracion/personas`, `/administracion/personas/[id]`, `/mi-area`, `/mi-area/equipo`, `/configuracion` |
| **E3 · Biblioteca y contenidos** | Canciones (agregar, buscar, etiquetas, enlaces, letra, BPM, página 2), repertorio, contenidos, material, recursos. | `/canciones`, `/repertorio`, `/repertorio/[id]`, `/cronograma/contenidos`, `/material/[id]`, `/recursos/[id]` |
| **E4 · Armar el programa** | Nueva reunión (tipo, plantilla, serie), editor completo (agregar, insertar, mover, subbloques, encabezados, tiempo libre, duraciones, canciones con tono, notas, predicador oculto, paralelo, borrar, límites), guardar, publicar, «Qué cambia», compartir, PDF y WhatsApp, catálogos. | `/cronograma`, `/cronograma/nueva`, `/cronograma/[id]`, `/cronograma/[id]/ver`, `/cronograma/[id]/compartir`, `/cronograma/catalogos`, `/calendario` |
| **E5 · Puestos y personas en la reunión** | Puestos, equipos de la reunión, participantes, participación, cobertura, disponibilidad propia y del equipo, confirmaciones, intercambios, tareas (recordatorios disparados a mano), cruces, calendario `.ics` en Android. | `/cronograma/[id]/puestos`, `/cronograma/[id]/equipos/[teamId]`, `/cronograma/[id]/participantes`, `/cronograma/[id]/participacion`, `/cobertura`, `/cobertura/personas`, `/disponibilidad`, `/disponibilidad/equipo`, `/confirmaciones`, `/api/calendario/mis-asignaciones` |
| **E6 · Comunicación** | Notas y respuestas (incluido que Administración no lea menciones ajenas), avisos (vencimiento disparado a mano), pedidos entre equipos, ensayos, Inicio de cada rol. | `/notas`, `/notas/[id]`, `/avisos`, `/pedidos`, `/ensayos`, `/ensayos/nuevo`, `/ensayos/[id]`, `/inicio`, `/mas` |
| **E7 · En vivo** | Iniciar, avanzar, suplente, ceder el control (teléfono + Mac), Responsable de otro equipo que recibe una cesión, Integrante confirmado y sin confirmar, perder la confirmación, interrumpir y reanudar, cambios durante el vivo, corte total (cable), pantalla bloqueada y app en segundo plano, cerrar, «ahora» público. | `/en-vivo/[id]`, `/reuniones/[id]` |
| **E8 · Después de la reunión** | Feedback (despacho disparado a mano; el correo de feedback exige https y queda fuera), observación, resumen, reportes, historial de acciones, diagnóstico. | `/feedback`, `/feedback/admin`, `/cronograma/[id]/observacion`, `/cronograma/[id]/resumen`, `/administracion/reportes`, `/administracion/historial`, `/administracion/diagnostico` |
| **E9 · Público e instalación** | Agenda pública sin sesión, instalar la app en la pantalla de inicio (con el cable conectado), abrirla sin red (cable desconectado). Web Push está diferido: solo se prueban los avisos dentro de la app. | `/`, `/demo/*` |
| **E10 · Transversal** | Script de axe y desbordes sobre todas las rutas por clase de rol; TalkBack en tres pantallas; letra grande; claro/oscuro; rotación; teclado que tapa campos; red lenta. | Todas |
| **E11 · UX** | Dos partes: (a) **recorrido experto** mío con heurísticas de Nielsen adaptadas a móvil; (b) **cinco tareas reales con personas que no armaron la app** (vos y, si se puede, uno o dos de la iglesia), sin guía, mientras yo observo y mido: «armar el domingo y publicarlo», «avisar que no puedo el domingo», «cargar una canción con su enlace y su letra», «sumar a alguien a mi equipo», «llevar el vivo». | Las de cada tarea |
| **E12 · Safari en iPad** | Los recorridos clave en WebKit y a ancho de tableta: ingresar, Inicio, editor (incluido mover actividades), ver cronograma, vivo, canciones, agenda pública, instalar en la pantalla de inicio. Solo lo que puede cambiar por el motor o el tamaño; no se repite la matriz de roles. | Las de cada recorrido |

### Las cinco tareas de UX (E11, parte b)

Las hace una persona que no armó la app, sin explicación previa, en el teléfono. Yo solo leo la consigna y observo: no ayudo salvo que se trabe más de 2 minutos (y eso se anota como fracaso). De cada una se mide: si la termina, cuánto tarda, cuántos toques sobran, dónde duda o vuelve atrás, y qué dice en voz alta («pensar en voz alta»). Al final, una pregunta: «del 1 al 5, ¿qué tan fácil fue?».

| # | Consigna (lo que se le lee) | Con qué cuenta | Terminada cuando |
| --- | --- | --- | --- |
| T1 | «Armá la reunión del próximo domingo con estas actividades [lista en papel] y publicala.» | Resp. Programa | La reunión está publicada con todas las actividades en orden y horario. |
| T2 | «Te asignaron para el domingo y no podés ir. Avisalo.» | Int. Música | El puesto queda en «No puedo» (o pidió un intercambio) y quien lo asignó recibe el aviso. |
| T3 | «Cargá esta canción [título, artista, enlace de YouTube y letra en papel] para que la vea el equipo.» | Resp. Música | La canción está en la biblioteca con el enlace y la letra, sin duplicar una existente. |
| T4 | «Sumá a [nombre] a tu equipo para que pueda ver sus asignaciones.» | Resp. Multimedia | La persona queda en el equipo y recibió la invitación (o la oferta). |
| T5 | «Llevá el vivo de esta reunión: empezá, avanzá dos actividades y pasale el control a [nombre].» | Resp. Programa + la Mac como segunda persona | El control lo tiene la otra persona y ella lo aceptó. |

Las hacés vos (T1 a T5) y, si se consigue, una o dos personas de la iglesia hacen al menos T2 y T3, que son las que más gente va a usar. Cada tarea se hace una sola vez por persona: si se repite, ya no mide la primera impresión.

**Ya conocido antes de empezar** (se confirma y se mide; no se cuenta como hallazgo nuevo): el arrastre de bloques que salta, el desborde horizontal del editor y de la ficha, el formulario de canciones con buscador aparte (y tu pedido de sugerencias), las pantallas de E15 a E21 nunca vistas con sesión, y los límites ya anotados en `PENDIENTES.md` §2 (control del vivo que se pierde a los 30 s, cuenta regresiva de la cesión por sondeo, Responsable de otro equipo que no toma directo, etc.).

---

## 5. Cómo se registra y se juzga cada prueba

Una fila por prueba, con identificador estable (`E4-07`):

| Campo | Contenido |
| --- | --- |
| Rol y estado | Qué cuenta y en qué estado (confirmada, suplente, suspendida…) |
| Ruta y pasos | Lo mínimo para repetirla |
| Esperado | Una línea **con su fuente** (`ROLES-V2.md`, `DECISIONS.md`, `PRD.md`, línea). Si los documentos se contradicen, la prueba queda como «Duda» y se te pregunta; no se adivina. |
| Obtenido | Una línea |
| Estado | Funciona · Falla · A medias · Conocido · Duda · Bloqueada (entorno) · No se probó |
| Severidad | Dos escalas, según el tipo (abajo) |
| Evidencia | Captura, video o salida de red, en [Crono-Docu: https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android](https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android) (todo ficticio) |

**Severidad:**
- **Funcional y seguridad:** Bloqueante (impide usar algo el domingo o expone datos), Alta, Media, Baja. Toda filtración de permisos es Bloqueante, se vea o no en pantalla.
- **UX:** escala de Nielsen 0–4 (4 = no se puede terminar la tarea; 1 = cosmético).

**Seguridad en tres niveles** para cada «no puede»: (1) la pantalla no lo ofrece; (2) la dirección directa lo rechaza; (3) llamar a la acción del servidor o a la RPC con la sesión de ese rol también lo rechaza, y la respuesta de red no trae datos que la pantalla oculta.

**Bloqueada (entorno)** separa lo que falla por el montaje (cron, límites, redirecciones, reloj) de lo que falla por la app.

**Revisión independiente:** los hallazgos de seguridad los revisa `rls-reviewer`; todos los demás pasan por `review-refuter` antes de entrar al informe. Yo no soy el único juez.

---

## 6. El informe final

`docs/informes/PASADA-ANDROID-<fecha>.md`, también como página para compartir si querés:

1. **Resumen**: cómo está la app para usarse un domingo.
2. **Qué funciona**: por etapa, con evidencia.
3. **Qué no funciona**: defectos por severidad, con pasos y captura.
4. **Qué mejorar**: flujos y UX, con el porqué (dónde se tropezó, cuántos pasos sobran), separando el recorrido experto de lo que vieron las personas en E11.
5. **Qué no tocar**: lo que funciona bien y conviene no romper.
6. **Matriz rol × acción** completa.
7. **Fallas del entorno**: lo que quedó sin probar y por qué.
8. **Recomendaciones priorizadas**, que pasan a `PENDIENTES.md` con su origen.

---

## 7. Herramientas y método

- **Skills y agentes:** diseño de pruebas (`cortex-test-designer`), sesiones exploratorias (`cortex-exploratory-tester`), contradictor del plan y de cada etapa (`cortex-adversarial-tester`), accesibilidad (`accessibility-scan`), revisión de interfaz y UX (`web-design-guidelines`, `impeccable` en modo crítica), refutador de hallazgos (`review-refuter`), seguridad (`rls-reviewer`) y auditoría de evidencia del informe (`cortex-evidence-auditor`).
- **Método:** partición por clases de equivalencia y valores límite; sesiones con carta de 60 a 120 minutos; matriz rol × acción con los tres niveles de seguridad; heurísticas de Nielsen con severidad 0–4 solo para UX.
- **Fuentes:** [Playwright · Android](https://playwright.dev/docs/api/class-android), [cartas de pruebas exploratorias (Tricentis)](https://www.tricentis.com/blog/creating-an-exploratory-testing-charter), [SBTM](https://helpmetest.com/blog/session-based-test-management/), [técnicas de diseño de casos](https://qaskills.sh/blog/test-case-design-techniques-guide), [pruebas por pares (TestRail)](https://www.testrail.com/blog/pairwise-testing/), [heurísticas móviles (UXmatters)](https://uxmatters.com/mt/archives/2014/06/empirical-development-of-heuristics-for-touch-interfaces.php).

---

## 8. Reglas

- Nada contra producción ni sus datos. Todo ficticio, todo local.
- Durante la pasada no se arregla nada: se anota. Los arreglos van después, en ramas propias, en el orden del informe (salvo que algo bloquee seguir; ahí te pregunto).
- No se repite una prueba por persona: si algo falla para una clase, se anota una vez.
- Cada etapa deja su informe parcial y su evidencia antes de pasar a la siguiente, y empieza con el control del reloj.
- Los cambios al entorno local (redirecciones, límites de Auth) se anotan y se deshacen al terminar.

## 9. Decisiones del propietario (14/11/2026)

1. **Navegador:** Chrome para todo; sin pasada en Brave.
2. **Segundo dispositivo:** no hay segundo teléfono; la segunda persona es la Mac con vista de celular. El iPad se usa para E12 (Safari).
3. **Ritmo:** E0 y E1 juntas, después una etapa por vez.
4. **Arreglos:** durante la pasada solo se anotan; se trabajan después.
5. **E11:** las cinco tareas las hace el propietario; se busca a una o dos personas de la iglesia para T2 y T3.

**Estado:** aprobado y en pausa; se retoma con E0.

## 10. Revisión del contradictor (14/11/2026)

Un agente aparte, en solo lectura, atacó la primera versión del plan. Se incorporó:

- El modo avión no corta la red con `adb reverse`; se reemplazó por el corte del cable o del reverse y la emulación por CDP.
- Probar bajo `/crono` y ajustar las redirecciones locales de Auth; subir los límites de Auth solo en local; sesión de 1 hora como observación.
- Los trabajos programados (pg_cron) se disparan a mano; el correo de feedback (exige https) y Web Push (diferido) quedan fuera.
- Fechas generadas al empezar cada etapa; control del reloj de la VM de Colima.
- Al menos una entrada por el camino real de invitación, porque el script se saltea validaciones.
- Cuentas nuevas para el vivo (suplente, Responsable de otro equipo, Integrante confirmado y no) y el caso del invitador que pierde el permiso.
- Rutas que faltaban (`/administracion`, `/recursos/[id]`, `/auth/*`, `.ics`), límites (200 actividades, 1440 min, 20 000 caracteres, página 2 de canciones) y el encuentro como dos reuniones de un día.
- Severidad separada para funcional/seguridad y para UX, «Esperado» con fuente, seguridad en tres niveles, estado «Conocido» y «Bloqueada (entorno)», revisión independiente de los hallazgos y E11 con personas reales.
- Cruce con los E2E existentes para no repetirlos, y automatización de axe y desbordes.

Se descartó un hallazgo: decía que no se podía aislar una organización de prueba porque no existía la columna `organization_id`; la columna se llama `org_id`, está en todas las tablas y la app es multiorganización.
