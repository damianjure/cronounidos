# Plan: pasada completa de la app en un Android conectado a la Mac

**Creado:** 14/11/2026. **Estado:** propuesta, a aprobar. **Dónde se corre:** solo en la Mac, contra el Supabase local, con datos ficticios. Nada de producción.

**Objetivo:** recorrer toda la app en un teléfono real como la usaría la iglesia un domingo, con una organización de prueba completa (personas, equipos, roles, canciones, programas armados), y terminar con un informe de qué funciona, qué no, qué mejorar y qué dejar como está, incluida la experiencia de uso (UX).

---

## 1. Cómo se conecta el teléfono

| Pieza | Cómo |
| --- | --- |
| App | Build de producción local (`next build` + `next start`), no el modo desarrollo: así se prueban el service worker, la caché sin red y la velocidad reales. |
| Base | El Supabase local (Colima), con una organización de prueba nueva. |
| Teléfono → Mac | Cable USB y `adb reverse` de los puertos de la app y de Supabase: el teléfono abre `http://localhost:…` como si la app estuviera en él. Sin tocar la red Wi-Fi ni exponer nada. |
| Control desde la Mac | Chrome de Android con depuración remota. Lo manejo con Playwright (`_android`, experimental) para navegar, tocar, escribir, leer la página, la consola y la red, y sacar capturas. Si `_android` falla, plan B: `adb forward` del socket de DevTools y conexión por CDP. |
| Evidencia | Capturas de la página (CDP), capturas de pantalla completa del teléfono (`adb exec-out screencap`) cuando importa la barra del sistema o el teclado, y videos cortos (`adb shell screenrecord`) para gestos. |
| Segunda persona | El navegador de la Mac hace de segunda cuenta para lo que necesita dos personas a la vez (vivo, confirmaciones, invitaciones). Si tenés un segundo teléfono, mejor. |
| Brave | Vos usás Brave. La pasada principal va en Chrome porque es el que Playwright controla de forma confiable; repito en Brave solo los recorridos clave (ingresar, editor, vivo, agenda pública) para ver si hay diferencias. |

### Lo que vas a tener que hacer vos con el dedo

- **Una sola vez:** activar «Opciones de desarrollador» y «Depuración USB», aceptar el aviso de la huella RSA al enchufar, y en Chrome activar `chrome://flags` → «Enable command line on non-rooted devices».
- **En las pruebas:** aceptar permisos del sistema (notificaciones, instalar la app en la pantalla de inicio), activar y desactivar el modo avión (corte de red real en el vivo), los gestos que la automatización no reproduce igual (arrastrar con el dedo, deslizar para borrar, mantener presionado, rotar el teléfono), el tamaño de letra del sistema y TalkBack en tres pantallas. Te aviso en cada momento qué tocar.

---

## 2. La organización de prueba («Iglesia Demo Pasada»)

Se carga con un script nuevo, `scripts/fixtures/pasada-android.mjs`, que aborta si no apunta al Supabase local (igual que `local-roles.mjs`), usa las mismas funciones que la app (`save_member_access`, `add_library_song`, el guardado del editor, etc.) para que la carga misma ya pruebe algo, y se puede reiniciar para repetir una etapa desde cero. Correos `@pasada.invalid`; contraseñas al azar en un archivo con permisos 600 fuera del repositorio.

### Personas y accesos (un representante por tipo, sin repetir)

| Cuenta | Acceso | Para qué está |
| --- | --- | --- |
| Admin | Administración | Todo lo de configuración, accesos e historial. |
| Pastor | Pastor (solo) | Lectura del borrador y del predicador oculto. |
| Pastor + Integrante de Música | Pastor combinado | Que una cosa no amplíe la otra. |
| Resp. Programa | Responsable de Programa | Arma, publica, opera el vivo, crea equipos. |
| Int. Programa | Integrante de Programa, sin facultades | Planifica, no asigna ni controla el vivo. |
| Int. Programa + vivo | Integrante de Programa con facultad de vivo | Inicia y cierra si está confirmado. |
| Resp. Música | Responsable de Música | Biblioteca, repertorio, su equipo, ensayos. |
| Int. Música | Integrante de Música | Lo que ve un músico. |
| Int. Música con facultades | Integrante de Música con «asignar» y «confirmar» | Facultades individuales. |
| Resp. Multimedia, Resp. Sonido, Resp. Transmisión, Resp. Sonido Stream | Responsable de cada equipo | Uno por equipo, solo para lo propio del área (letras, material, lectura de canciones). |
| Int. de dos equipos | Integrante de Multimedia y de Sonido | Que lo de un equipo no valga en el otro. |
| Pendiente | Cuenta registrada sin aprobar | Pantalla de espera. |
| Invitado | Invitación con oferta sin responder | Bandeja de ofertas en Inicio. |
| Suspendida, Eliminada | Estados de cuenta | Qué ve y qué no. |
| Persona sin cuenta (×8) | Solo en el directorio | Asignaciones y «No se avisará a nadie». |
| Anónimo | Sin sesión | Agenda pública y «ahora». |

Unas 20 cuentas y 8 personas sin cuenta. Nombres inventados, algunos repetidos a propósito (dos «Juan Pérez») para probar cómo se distinguen.

### Equipos

Los seis base (Programa, Música, Multimedia, Sonido, Transmisión, Sonido Stream), con funciones/puestos cargados (guitarra, bajo, batería, teclado, voces, coro, proyección, cámara, consola), un equipo creado por Programa y uno vacío.

### Canciones (~30)

Combinaciones que cubren cada caso una vez: con y sin Spotify, YouTube, enlace de letra/acordes, letra cargada, BPM y tono; etiqueta Música, Coro o ambas; una inactiva; títulos con tildes y parecidos («Cuán grande es Él» / «Cuan grande») para la búsqueda y los duplicados; una con letra muy larga.

### Programas

| Reunión | Qué tiene | Para probar |
| --- | --- | --- |
| Domingo completo (publicado, próximo domingo) | Encabezados y secciones, subbloques, alabanza con 5 canciones con tono, predicación con predicador oculto, ofrenda, anuncios, tiempo libre, notas por equipo, todos los puestos asignados (confirmados, pendientes y rechazados) y un programa paralelo (niños). | El caso «normal» de punta a punta. |
| Encuentro de 2 días (borrador) | Unas 25 actividades, títulos y nombres de personas largos, 660 min, paralelas. | Desbordes de pantalla y listas largas (el defecto de tu captura). |
| Domingo con cambios sin publicar | Versión publicada + borrador distinto. | «Qué cambia», «Borrador · hay versión publicada». |
| Reunión de hoy | Publicada, empieza en minutos. | El vivo. |
| Reunión pasada | Finalizada. | Feedback, observaciones, resumen. |
| Ensayo de Música, serie semanal desde plantilla, reunión cancelada | — | Ensayos, series y estados. |

Más: disponibilidad cargada (con fechas que generan cruces), tareas (una vencida), un intercambio pendiente, un pedido entre equipos, material de Multimedia y avisos.

---

## 3. Cómo se evita repetir pruebas

- **Una prueba por clase, no por persona.** Las cuentas se agrupan por lo que pueden hacer. Cada «puede / no puede» se prueba una vez, con un representante. Ejemplo: «un Integrante no edita la agenda» se prueba con Int. Música, no con los cinco Integrantes.
- **Matriz rol × acción.** Se prueban solo las celdas donde el comportamiento cambia. Para cada «no puede», además de ver que el botón no está, se intenta entrar por la dirección directa: ocultar un botón no es protegerlo.
- **Cada flujo de punta a punta una vez**, con el rol que lo haría en la vida real (Programa arma el domingo, Música carga el repertorio, etc.).
- **Dar y sacar permisos:** dar → comprobar el efecto → sacar → comprobar que se fue, sin cerrar sesión y después de recargar.
- **Lo transversal una vez por pantalla**, no por rol: tema claro/oscuro, letra grande, sin red, rotación, accesibilidad, teclado tapando campos.
- **Dos personas a la vez** solo donde la interacción es el punto: vivo (relevo, cesión, suplente), confirmaciones, invitaciones, intercambios.

---

## 4. Etapas

Cada etapa es una sesión de 1 a 2 horas con un objetivo («carta») y su propio informe parcial. Se pueden hacer en días distintos; la organización de prueba se reinicia cuando hace falta.

| Etapa | Qué cubre | Rutas principales |
| --- | --- | --- |
| **E0 · Montaje y humo** | Conectar el teléfono, build, carga de datos, ingresar, primera captura, comprobar que el control desde la Mac funciona. | `/ingresar`, `/inicio` |
| **E1 · Cuentas e ingreso** | Registro, ingresar, recuperar y cambiar clave, completar perfil, cuenta pendiente, unirse por enlace, ofertas de invitación (aceptar/rechazar), «Primeros pasos», salir. | `/registro`, `/recuperar`, `/actualizar-clave`, `/cambiar-clave`, `/completar-perfil`, `/pendiente`, `/unirse`, `/confirmar-enlace`, `/salida` |
| **E2 · Personas, equipos y accesos** | Alta de personas y duplicados, invitar, dar/sacar niveles y facultades, Pastor combinable, sucesión de Responsable, retirar integrante, suspender, reactivar y eliminar cuenta, historial de facultades. La matriz rol × acción se completa acá. | `/personas`, `/administracion/personas`, `/administracion/personas/[id]`, `/mi-area`, `/mi-area/equipo`, `/configuracion` |
| **E3 · Biblioteca y contenidos** | Canciones (agregar, buscar, etiquetas, enlaces, letra, BPM), repertorio, contenidos, material. | `/canciones`, `/repertorio`, `/repertorio/[id]`, `/cronograma/contenidos`, `/material/[id]` |
| **E4 · Armar el programa** | Nueva reunión (tipo, plantilla, serie), editor completo (agregar, insertar, mover, subbloques, encabezados, tiempo libre, duraciones, canciones con tono, notas, predicador oculto, programa paralelo, borrar), guardar, publicar, «Qué cambia», compartir y PDF/WhatsApp, catálogos. | `/cronograma`, `/cronograma/nueva`, `/cronograma/[id]`, `/cronograma/[id]/ver`, `/cronograma/[id]/compartir`, `/cronograma/catalogos`, `/calendario` |
| **E5 · Puestos y personas en la reunión** | Puestos, equipos de la reunión, participantes, participación, cobertura, disponibilidad propia y del equipo, confirmaciones, intercambios, tareas, cruces de horario. | `/cronograma/[id]/puestos`, `/cronograma/[id]/equipos/[teamId]`, `/cronograma/[id]/participantes`, `/cronograma/[id]/participacion`, `/cobertura`, `/cobertura/personas`, `/disponibilidad`, `/disponibilidad/equipo`, `/confirmaciones` |
| **E6 · Comunicación** | Notas y respuestas, avisos, pedidos entre equipos, ensayos, Inicio de cada rol. | `/notas`, `/notas/[id]`, `/avisos`, `/pedidos`, `/ensayos`, `/ensayos/nuevo`, `/ensayos/[id]`, `/inicio`, `/mas` |
| **E7 · En vivo** | Iniciar, avanzar, suplente, ceder el control con aceptación (teléfono + Mac), perder la confirmación, interrumpir y reanudar, cambios durante el vivo, corte de red real (modo avión), cerrar la reunión, «ahora» público. | `/en-vivo/[id]`, `/reuniones/[id]` |
| **E8 · Después de la reunión** | Feedback, observación, resumen, reportes, historial de acciones, diagnóstico. | `/feedback`, `/feedback/admin`, `/cronograma/[id]/observacion`, `/cronograma/[id]/resumen`, `/administracion/reportes`, `/administracion/historial`, `/administracion/diagnostico` |
| **E9 · Público e instalación** | Agenda pública sin sesión, instalar la app en la pantalla de inicio, abrir sin red, notificaciones. | `/`, `/demo/*` |
| **E10 · Transversal** | Accesibilidad automática (axe) en cada pantalla, TalkBack en tres pantallas clave, letra grande del sistema, claro/oscuro, rotación, teclado que tapa campos, velocidad en red lenta simulada, desbordes horizontales en todas las rutas. | Todas |
| **E11 · UX como usuario final** | Cinco tareas reales sin guía, midiendo pasos y tropiezos: «armar el domingo y publicarlo», «avisar que no puedo el domingo», «cargar una canción con su enlace y su letra», «sumar a alguien a mi equipo», «llevar el vivo». Más una revisión con las heurísticas de Nielsen adaptadas a móvil. | Las de cada tarea |

Ya sé de antemano que hay que confirmar o medir estas cosas: el arrastre de bloques que salta, el desborde horizontal del editor y de la ficha de actividad, el formulario de canciones con buscador aparte (y tu pedido de sugerencias al escribir) y las pantallas de E15 a E21 que nunca se vieron con sesión.

---

## 5. Cómo se registra cada prueba

Una fila por prueba, con un identificador estable (`E4-07`):

| Campo | Contenido |
| --- | --- |
| Rol | Qué cuenta |
| Ruta y pasos | Lo mínimo para repetirla |
| Esperado / Obtenido | Una línea cada uno |
| Estado | Funciona · Falla · A medias · Bloqueada · No se probó |
| Severidad | 0 a 4 (escala de Nielsen: 4 = impide terminar la tarea, 1 = cosmético) |
| Evidencia | Captura o video en `docs/informes/pasada-android/` (todo ficticio) |

Una falla de seguridad (ver o hacer algo que el rol no debería) va siempre como severidad 4, se vea o no en pantalla.

---

## 6. El informe final

`docs/informes/PASADA-ANDROID-<fecha>.md`, también como página para compartir si querés:

1. **Resumen**: en una pantalla, cómo está la app para usarse un domingo.
2. **Qué funciona**: por etapa, con evidencia.
3. **Qué no funciona**: defectos ordenados por severidad, con pasos para reproducir y captura.
4. **Qué mejorar**: flujos y UX, con el porqué (dónde se tropezó, cuántos pasos sobran).
5. **Qué no tocar**: lo que funciona bien y conviene no romper.
6. **Matriz rol × acción** completa.
7. **Recomendaciones priorizadas**, que pasan a `PENDIENTES.md` con su origen.

Antes de entregarlo, una revisión de la evidencia: cada afirmación tiene su captura o su paso reproducible.

---

## 7. Herramientas y método

- **Skills que uso:** diseño de pruebas (condiciones y cobertura, `cortex-test-designer`), pruebas exploratorias por sesiones (`cortex-exploratory-tester`), accesibilidad automática (`accessibility-scan`), revisión de interfaz y UX (`web-design-guidelines`, `impeccable` en modo crítica) y revisión de evidencia del informe (`cortex-evidence-auditor`).
- **Método:** partición por clases de equivalencia y valores límite para no repetir; sesiones exploratorias con carta de 60 a 120 minutos; matriz rol × acción que prueba también el acceso directo; heurísticas de Nielsen con escala de severidad 0–4.
- **Fuentes:** [Playwright · Android](https://playwright.dev/docs/api/class-android), [cartas de pruebas exploratorias (Tricentis)](https://www.tricentis.com/blog/creating-an-exploratory-testing-charter), [SBTM](https://helpmetest.com/blog/session-based-test-management/), [técnicas de diseño de casos](https://qaskills.sh/blog/test-case-design-techniques-guide), [pruebas por pares (TestRail)](https://www.testrail.com/blog/pairwise-testing/), [heurísticas móviles (UXmatters)](https://uxmatters.com/mt/archives/2014/06/empirical-development-of-heuristics-for-touch-interfaces.php).

---

## 8. Reglas

- Nada contra producción ni sus datos. Todo ficticio, todo local.
- Durante la pasada no se arregla nada: se anota. Los arreglos van después, en ramas propias, en el orden del informe (salvo que algo bloquee seguir; ahí te pregunto).
- No se repite una prueba por persona: si algo falla para una clase de rol, se anota una vez.
- Cada etapa deja su informe parcial y su evidencia antes de pasar a la siguiente.

## 9. Lo que necesito que decidas

1. **Navegador principal:** Chrome para la pasada completa y Brave solo para los recorridos clave (propuesto), o todo en Brave.
2. **Segundo dispositivo:** ¿tenés otro teléfono para las pruebas de dos personas? Si no, uso la Mac.
3. **Ritmo:** todas las etapas seguidas o una por sesión (propuesto: E0 y E1 juntas, después una por vez).
4. **Arreglos:** confirmar que durante la pasada solo se anota y se arregla después.
