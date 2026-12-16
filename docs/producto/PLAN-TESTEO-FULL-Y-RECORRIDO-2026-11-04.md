# Plan: testeo full por rol, análisis de UX y recorrido guiado — 04/11/2026

**Estado: plan, sin ejecutar, EN PAUSA por pedido del propietario (04/11/2026).** Al retomar, empezar por la sección 8. Nada de lo de abajo está hecho, salvo la Fase 1 (auditoría de UX por lectura del código), que está en el informe [UX-AUDITORIA-FASE1-2026-11-04](https://github.com/damianjure/Crono-Docu/blob/main/informes/UX-AUDITORIA-FASE1-2026-11-04.md). Cuatro de las seis decisiones de la sección 1 están resueltas (04/11); faltan las cuentas en Preview y los voluntarios, y la conexión USB tiene un bloqueo.

Se armó a partir de lo hablado en una sesión de trabajo el 04/11/2026 y se **ajustó al código de `main` (`fb7a4c0`)**: «Producción» ya no es un rol (lo reemplazó el equipo «Programa»), así que la matriz de roles de abajo difiere de la de los documentos del 26 y 27/10 (`docs/producto/RESUMEN-ROLES-Y-VISTAS-2026-10-27.md`).

## 0. Qué se quiere lograr

1. **Recorrido guiado** para alguien nuevo: que muestre cómo funciona la app, con buenas prácticas, bien visual y con movimiento, y que deje claro **dónde apretar y dónde no**.
2. **Testeo full** como usuario, página por página, **por cada rol**, con depuración USB en un celular real.
3. **Análisis de comprensión (UX)** en ese mismo testeo: si cada página se entiende y si hay demasiada información, con foco en «Mi espacio»: Mi área, Configuración, Avisos, Feedback y Disponibilidad.

## 1. Decisiones abiertas del propietario

| # | Pregunta | Por qué importa | Respuesta |
|---|---|---|---|
| 1 | **Conexión USB.** A: me conecto a tu computadora con Remote Control y corro `adb` + Playwright contra el celular. B: corrés vos los scripts y me pasás logs y capturas. ¿Android, iPhone o ambos? | Mi sesión corre en la nube y no ve el USB. iPhone exige una Mac con Safari Web Inspector. | **Resuelta (04/11): A.** Me conecto a la computadora del propietario con Remote Control. **Bloqueo vigente:** la computadora del propietario no ofrece sus carpetas a sesiones en la nube (`not_available`). El propietario confirmó el 04/11 que la app de Claude **ya está actualizada**, pero la carpeta «Crono Unidos» sigue sin aparecer compartida y en ese momento él estaba en un entorno de nube. Dispositivos: **un Android y un iPhone simulado** (ver sección 8). |
| 2 | **Entorno y cuentas.** Confirmar que el Supabase de **Preview** es el entorno de prueba y crear (o autorizar a crear) una cuenta por rol. | No se toca Production. Credenciales solo por variable de entorno, nunca en el repo. Datos ficticios. | **Pendiente.** |
| 3 | **Voluntarios.** ¿Hay 3 a 5 personas de distintos roles para las pruebas por tarea? | Mi revisión no reemplaza probar con personas reales. | **Pendiente.** |
| 4 | **Menú y nombres.** ¿Se puede reorganizar «Más» y renombrar cosas, o los nombres actuales ya los conoce la gente? | Condiciona la Fase 5 (arreglos de UX). | **Resuelta (04/11): sí, se puede** reorganizar «Más» y renombrar (cada cambio se propone primero en el informe de UX). |
| 5 | **Librería de movimiento.** ¿Se aprueba **Motion** (motion.dev) como dependencia nueva? ¿O se pensaba en otra cosa? | Hoy el repo solo usa CSS y WAAPI. | **Resuelta (04/11): sí, Motion** aprobado como dependencia nueva. |
| 6 | **Dónde vive el recorrido.** ¿Dentro de la app (primer ingreso y botón «Ver recorrido») o como página de demostración aparte? | Cambia el alcance de la Fase 6. | **Resuelta (04/11): ambas.** Dentro de la app (aviso la primera vez y botón «Ver recorrido») y también como página de demostración aparte. |

## 2. Plan 1 · Recorrido guiado con movimiento

**Hoy:** solo CSS y WAAPI; `RouteArrival` hace un fundido de 160 ms y respeta `prefers-reduced-motion`. Existen `/demo/sistema`, `/demo/editor` y `/demo/cronograma`.

**Idea central:** el recorrido oscurece todo menos lo que se puede tocar. Cada paso marca con un anillo animado «Tocá acá» y deja inertes los controles que no van.

| Fase | Contenido |
|---|---|
| 0 | Decisiones 5 y 6 de la sección 1. |
| 1 | **Mapa de «dónde tocar»** por rol: 4 a 7 pasos por pantalla con elemento objetivo, acción, qué NO se toca y qué se aprende. |
| 2 | **Motor del recorrido**, cargado bajo demanda (`LazyMotion` + `domAnimation`). Spotlight con recorte, tarjeta guía y anillo pulsante. En celular, hoja inferior; en escritorio, popover. |
| 3 | **Datos de práctica**: modo demo con datos ficticios en memoria, sin escribir en Supabase. Reutiliza las reuniones DEMO (`docs/DATOS-DEMO.md`) y `/demo/*`. |
| 4 | **Guiones por rol** (ver sección 3): cada uno recorre solo lo que ese rol ve. |
| 5 | **Pulido del movimiento** (reglas abajo). |
| 6 | **Verificación**: tests de pasos y roles, E2E móvil y escritorio, axe, reduced-motion, PWA. |

**Reglas de movimiento**
- Animar solo `transform` y `opacity`, de 150 a 300 ms, con resortes suaves.
- Con `prefers-reduced-motion` no hay animación: los pasos aparecen sin movimiento.
- Colores solo desde `src/app/tokens.css`, nunca literales (AGENTS.md).
- Foco gestionado, `Esc` para salir, «Saltar» siempre visible, texto leído por lector de pantalla.
- El recorrido nunca bloquea la navegación real ni escribe datos reales.

**Recuerdo de «ya lo vio»:** `localStorage` es lo más simple; persistirlo en la base es una decisión aparte (ya anotado en `STATUS.md`, punto B2).

**Orden:** el recorrido va **después** de los arreglos de UX. Un tour que explica una pantalla confusa es un parche: primero hay que simplificar la pantalla.

## 3. Roles y cuentas de prueba (según `main` en `fb7a4c0`)

El modelo vigente: roles globales **Admin** y **Consulta**; por equipo, nivel **Responsable**, **Colabora** («Integrante») o **Solo ve** (retirado de las opciones, pero guardado). El equipo **Programa** (`area_key = program`) reemplaza a Producción; hay cinco equipos base: Música, Sonido, Stream, Multimedia y Programa. Antes de armar las cuentas hay que confirmar este modelo leyendo `docs/DECISIONS.md` y las migraciones de `roles-programa`.

| # | Cuenta | Qué se espera ver |
|---|---|---|
| 1 | Invitado (sin sesión) | `/`, `/reuniones/[id]`, `/salida`: solo actividades, horario y duración publicados. |
| 2 | Pendiente de aprobación | `/pendiente`, sin acceso al resto. |
| 3 | Integrante (Colabora) de un equipo no Programa | Menú corto. |
| 4 | Responsable de **cada** equipo (Música, Sonido, Stream, Multimedia) | Mi área y Equipo del área. |
| 5 | Responsable de **Programa** | Menú de coordinación, cronograma, en vivo, revisión. |
| 6 | Colabora de **Programa** | Edita el cronograma; «Enviar a revisión» si no tiene `publish`. |
| 7 | Consulta (con y sin «puede hacer pedidos») | Solo lectura y Pedidos. |
| 8 | Admin | Administración, Personas, Reportes, Diagnóstico, Feedback admin. |
| 9 | Combinados (p. ej. Consulta con un equipo) | El menú cambia. |

Correos con dominio `.invalid`, datos ficticios, credenciales fuera del repo. «Productor temporal» y «Conducción» (pases temporales) siguen fuera, para después del piloto.

## 4. Plan 2 · Testeo full por rol con depuración USB

**Preparación.** Android con depuración USB y Chrome, `adb` en la computadora, túnel `adb forward tcp:9222 localabstract:chrome_devtools_remote`, `chrome://inspect` o Playwright por CDP. iPhone: Safari Web Inspector desde una Mac. Entorno: Supabase de Preview, nunca Production.

**Ciclo por rol (el mismo para todos)**
1. Iniciar sesión y revisar que el menú corresponda al rol.
2. Abrir cada página que le toca.
3. **Escribir a mano las URL prohibidas.** Debe aparecer la pantalla de acceso denegado, nunca datos.
4. Ejecutar sus acciones reales.

**En cada página:** consola sin errores, red sin 4xx/5xx inesperados, sin desborde horizontal, objetivos táctiles suficientes, axe, tema claro, oscuro y sistema, estados vacío/carga/error, botón Atrás, rotación, teclado en escritorio.

**Flujos transversales (con dos dispositivos cuando haga falta)**
- Registro, `/pendiente`, aprobación por el admin, ingreso, recuperar y cambiar clave, completar perfil.
- Crear reunión, editar con arrastre táctil por el handle y alternativa con botones, publicar, duplicar (las confirmaciones se reinician).
- Enviar a revisión y devolver con motivo.
- Modo en vivo: ceder control, estirar/cortar, cerrar, y feedback a los 10 minutos.
- Cortar el Wi‑Fi y reconectar; modo avión; instalar la PWA; bloquear y desbloquear el teléfono.
- Vista escenario a 3 m.

**Cierra la lista «Sin verificar» de `STATUS.md`** (pantallas con sesión real, PWA en dispositivo, vista escenario, «Ceder a»/«Cerrar reunión», paleta «Papel y tinta»/Everforest).

**Resultados:** un informe en [Crono-Docu: informes](https://github.com/damianjure/Crono-Docu/blob/main/informes) con severidad, capturas y logs (`adb logcat`, DevTools). Los arreglos van en PRs chicos aparte. Antes de cada PR: `npm run verify`, porque GitHub Actions está apagado.

## 5. Capa de UX en cada página

1. **Ficha por página**, de 0 a 2 en: ¿se entiende para qué sirve a los 5 segundos?, ¿la acción principal es evidente?, ¿la cantidad de información es adecuada?, ¿el vocabulario es claro?, ¿los estados vacío, error y sin acceso orientan?, ¿se puede volver y deshacer?, ¿el nombre del menú coincide con el título? Cada puntaje con captura.
2. **Densidad medida:** un script de Playwright cuenta, a 375×812 y 1280×800, pantallas de scroll, controles interactivos, palabras en la primera pantalla y botones con estilos distintos.
3. **Glosario** de todos los términos visibles; marcar los de doble sentido y la jerga interna.
4. **Pruebas por tarea, sin pistas**, por rol. Ejemplos: «cambiá el tema», «fijate si tenés avisos», «dejá tu feedback», «marcá que el 15 no estás», «marcá tu área como lista», «cambiá de reunión en Mi área», «publicá la reunión», «aprobá a una persona nueva». Se mide toques, desvíos y dudas.
5. **Revisión experta:** heurísticas de Nielsen, carga cognitiva, divulgación progresiva y WCAG; se pueden usar las skills `design:design-critique`, `design:accessibility-review` y `design:ux-copy`.
6. **Foco «Mi espacio»** (Inicio, Mi área, Equipo del área, Configuración, Avisos, Feedback, Disponibilidad, Más, Mis datos): mapa de toques por rol, prueba de ubicación («¿dónde buscarías X?») y tres alternativas con boceto, sin implementar:
   - **A.** Mantener la estructura y arreglar nombres, agrupación y textos.
   - **B.** Una pantalla «Mi espacio» que reúna avisos, feedback, disponibilidad, datos y configuración, dejando Mi área solo para el trabajo del equipo.
   - **C.** Reducir Mi área a pestañas (Estado, Tareas, Indicaciones).

**Límite:** mi análisis es una revisión experta y una simulación de primera vez. **No reemplaza** probar con personas reales; por eso la Fase 3 usa voluntarios, apoyándose en el kit del piloto físico (`docs/producto/PILOTO-FISICO-2026-10-28.md`).

## 6. Orden de las fases

| # | Fase | Necesita | Estado |
|---|---|---|---|
| 0 | Preparación: cuentas por rol en Preview, celular con USB (o scripts) | Decisiones 1 y 2 | Pendiente |
| 1 | Auditoría de UX por lectura del código | Nada | **Hecha** (parcial: falta editor, en vivo, Administración, Repertorio, Pedidos, Calendario, Confirmaciones y registro) |
| 2 | Recorrido funcional más UX por rol en dispositivo real | USB y cuentas | Pendiente |
| 3 | Pruebas por tarea con voluntarios (3 a 5) y mi simulación de primera vez | Decisión 3 | Pendiente |
| 4 | Informe de UX: top 10, impacto y esfuerzo, recomendación para «Mi espacio» | Decisión del propietario | Pendiente |
| 5 | Arreglos en PRs chicos: primero textos y estructura, después estilo | Decisión 4 y aprobación | Pendiente |
| 6 | Recorrido guiado con Motion (Plan 1) sobre la UI ya mejorada | Decisiones 5 y 6 | Pendiente |

## 7. Reglas del repo que aplican

- `src/app/tokens.css` es la única fuente de colores (`DESIGN.md`); ningún color literal en componentes ni CSS.
- Mobile-first y PWA; temas claro, oscuro y sistema.
- Nada de datos reales de personas, teléfonos, notas ni feedback; no copiar a semillas.
- No tocar Production ni los Supabase de caja-chica o docu-media-us.
- Sin WhatsApp, Google OAuth ni ProPresenter sin aprobación nueva.
- Cada cambio de estado actualiza `docs/STATUS.md`; verificación local (`npm run verify`) mientras GitHub Actions siga apagado.

## 8. Pausa y para retomar

**El propietario puso este tema en pausa el 04/11/2026** y pidió dejar por escrito lo que falta para retomarlo. Quien lo retome (incluida otra sesión de Claude) debe leer esta sección, la nota de `docs/STATUS.md` y el informe [UX-AUDITORIA-FASE1-2026-11-04](https://github.com/damianjure/Crono-Docu/blob/main/informes/UX-AUDITORIA-FASE1-2026-11-04.md), y **preguntar solo lo que sigue abierto**.

**Ya respondido (no volver a preguntar)**
- Conexión: opción A (conexión a la computadora del propietario con Remote Control).
- Menú: se puede reorganizar y renombrar (cada cambio se propone primero en el informe de UX).
- Motion: aprobado como dependencia nueva.
- Recorrido: dentro de la app y también como página de demostración.
- Dispositivos: **un celular Android y un iPhone simulado.** El iPhone simulado no necesita una Mac con Safari Web Inspector, pero tampoco prueba el comportamiento real de Safari y de la PWA en iOS (instalación, almacenamiento, notificaciones): esa parte queda como limitación declarada, no como verificada.
- La app de Claude de la computadora del propietario ya está actualizada.
- U2 (cerrar sesión en escritorio) quedó sin efecto: el propietario ya lo resolvió.

**Lo que el propietario responderá al retomar**
1. **Cuentas de prueba en Preview** (decisión 2): confirmar que el Supabase de Preview es el entorno de prueba y si las cuentas por rol las crea él o autoriza a crearlas. Credenciales solo por variable de entorno, nunca en el repo.
2. **Voluntarios** (decisión 3): si hay 3 a 5 personas de distintos roles para las pruebas por tarea.
3. **Android:** confirmar que es un celular físico (con depuración USB) y el modelo. Se asumió físico porque se pidió depuración USB; no está confirmado.
4. **Conexión a la computadora:** la carpeta «Crono Unidos» no aparece compartida. Al retomar hará falta que el propietario esté en su computadora, la comparta con Remote Control y confirme que aparece; si no se logra, queda la opción B (él corre los scripts y pasa logs y capturas).

**Qué se puede hacer sin esas respuestas:** seguir con la Fase 1 en el resto de la app (editor, modo en vivo, Administración, Repertorio, Pedidos, Calendario, Confirmaciones y registro), que no necesita cuentas ni dispositivo.
