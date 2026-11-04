# Auditoría de UX · Fase 1 (lectura del código) — 04/11/2026

**Qué es.** Primera fase del plan de testeo full: revisión **estática** de si la app se entiende, centrada en el grupo «Mi espacio» (Inicio, Mi área, Equipo del área, Configuración, Avisos, Mi feedback, Mi disponibilidad, Más y la barra lateral/inferior). **No se ejecutó la app, no se vio ninguna pantalla renderizada, no hubo usuarios.** Todo lo de abajo son **hipótesis leídas en el código**: cada una indica cómo confirmarla en la Fase 2 (dispositivo real) o en la Fase 3 (prueba por tareas con voluntarios).

**Qué se leyó.** `src/lib/nav.ts`, `src/components/shell.tsx`, `src/components/notice-bell.tsx`, `src/app/mas`, `inicio`, `mi-area` (+`equipo`), `configuracion`, `avisos`, `feedback`, `disponibilidad`, y los `<h1>` de las 46 páginas. **No se leyeron** todavía el editor, el modo en vivo, Administración, Repertorio, Pedidos, Calendario, Confirmaciones ni el flujo de registro: quedan para la pasada completa.

**Cambios en la app:** ninguno. Solo este documento.

**Base del código y actualización.** El análisis se hizo sobre `13307fb`. Al traer `main` (`fb7a4c0`, 04/11/2026) se volvieron a comprobar U1, U3, U4, U5, U6, U8 y U9: **siguen valiendo**, con números de línea corridos unas pocas líneas (`mas/page.tsx` y `mi-area/page.tsx` cambiaron). Dos cambios de `main` importan: **«Producción» dejó de ser un rol** (lo reemplazó el equipo «Programa», con nivel Responsable/Colabora) y **Más → «Tu cuenta» ahora incluye «Mis datos»** (`/completar-perfil`).

## 1. Corrección a lo dicho antes

Se dijo que «no existe una pantalla Mi espacio». Es inexacto: **«Mi espacio» existe como nombre, pero no como pantalla propia**. Es un alias de `/inicio`:

| Dónde | Qué dice | A dónde va |
|---|---|---|
| Encabezado de escritorio (`shell.tsx:174-181`) | Ícono de persona, `title`/`aria-label` «Mi espacio» | `/inicio` |
| Más → «Tu cuenta» (`mas/page.tsx:106-109`) | «Mi espacio» con ícono de **entrar** (`LogIn`) | `/inicio` |
| Barra inferior y barra lateral | «Inicio» | `/inicio` |
| Título de la página | `<h1>Inicio</h1>` | — |

Una misma página tiene tres nombres y dos íconos. Los documentos de investigación (`docs/investigacion/crono-us/07` y `17`) proponían convertir Inicio en «Mi espacio» con avisos, disponibilidad y feedback adentro; lo construido quedó a medias: se conservó el nombre en dos lugares, pero Avisos, Disponibilidad y Feedback siguen siendo páginas aparte.

## 2. Hallazgos

Severidad provisoria: **P1** puede impedir una tarea o confundir a casi todos; **P2** genera dudas o desvíos; **P3** pulido.

### U1 · «Mi espacio» / «Inicio» / ícono de persona — P1
Ver sección 1. Un ícono de persona sugiere perfil o cuenta (cambiar clave, salir, preferencias), pero lleva a la pantalla de inicio. En Más, el ícono de «entrar» para algo que ya está dentro de la sesión puede leerse como «iniciar sesión».
**Confirmar:** pregunta 5 s («¿qué esperás que abra este ícono?»), prueba de ubicación.
**Dirección posible (no decidida):** un solo nombre para `/inicio`; el ícono de persona abre un menú de cuenta.

### U2 · Cerrar sesión en escritorio — SIN EFECTO
Hallazgo retirado el 04/11/2026: el propietario informó que ya lo resolvió. **No se verificó en el código ni en pantalla** y no cuenta en el informe. Lo que motivó la duda, tal como estaba en `13307fb`: «Cerrar sesión» solo existía en `/mas` y la barra lateral de escritorio no enlazaba a `/mas`.

### U3 · Los grupos no coinciden entre escritorio y celular, ni con lo que contienen — P2
| Elemento | Barra lateral (`shell.tsx:25-41`) | «Más» (`mas/page.tsx:12-27`) |
|---|---|---|
| Disponibilidad, Mi feedback | «Gente» | «Personas» |
| Canciones, Repertorio, Pedidos | «Música» | «Música y pedidos» |
| Configuración | «Cuenta» (con Administración) | **«Administración»** (con Administración) |
| Avisos, «Mi espacio», Agenda pública, cerrar sesión | — | «Tu cuenta» |

Configuración (tema, instalar, modo de pantalla) cae bajo «Administración» para una persona que no administra nada, y queda **fuera** de «Tu cuenta», que es donde se la buscaría. La misma persona ve otros nombres de grupo según el dispositivo.
**Confirmar:** prueba de ubicación «¿dónde cambiás el tema?» y «¿dónde cerrás sesión?» en celular y en escritorio.

### U4 · «Área», «equipo» y «Equipo del área» se mezclan — P1
La base tiene una sola entidad (`teams`), pero la interfaz usa:
- **«Mi área»** para el lugar de trabajo (preparación),
- **«Equipo del área»** para las *personas* de esa área (`mi-area/equipo`),
- **«Personas y equipos»** en el menú,
- **«Contenido de tu equipo»** en `cronograma/[id]/equipos/[teamId]`,
- **«Áreas»** y «áreas pendientes» en Inicio.

Para alguien nuevo no es evidente si «equipo» y «área» son lo mismo, ni si «Equipo del área» es una persona, un grupo o una configuración.
**Confirmar:** glosario con 3 a 5 voluntarios («señalá qué es un área y qué es un equipo»).
**Dirección posible:** elegir una palabra para la entidad y otra para «las personas de…», y aplicarlas en todo el texto visible. Cualquier cambio de nombre es decisión del propietario.

### U5 · Mi área: jerga, ruido y un callejón sin salida — P2
Mi área apila cuatro paneles (próximo paso, estado, tareas, indicaciones por bloque) con muchos formularios (`mi-area/page.tsx`).
- Subtítulo «**Preparación de la reunión, aparte de la cobertura de personas**» (`:89`): «cobertura» es un concepto interno de coordinación (Programa, antes Producción); para un integrante no explica nada.
- Para cambiar de reunión hay que elegir y apretar «**Ver**» (`:141`): es un formulario GET, no un cambio inmediato; fácil de no ver y de pensar que ya se cambió.
- «**Tu próximo paso**» aparece en Inicio y en Mi área (`:195`, `:241`) con el mismo rótulo y distinto contenido.
- Estados «Pendiente / Lista / No interviene» y conteo «N de M necesarias»: «necesarias» no se define en la pantalla.
- Acciones principales detrás de `<details>` («Editar», «Agregar tarea»): no se descubren sin tocar.
- Sin área: «Todavía no tenés un área asignada.» (`:61`) no dice **qué hacer ni a quién pedirlo**.
**Confirmar:** medir densidad (scroll, controles, palabras en la primera pantalla) a 375×812 y 1280×800; tarea «Marcá tu área como lista».

### U6 · Configuración: lo que dice y lo que falta — P3 (P2 si se espera más)
- Subtítulo «Tu espacio de trabajo, a tu manera» (`configuracion/page.tsx:31`) usa «espacio» con otro sentido (U1).
- «**Zona horaria**» se ve como un ajuste pero es texto fijo con una píldora (`:47-52`): no se puede cambiar y no explica por qué.
- **No hay cuenta ni notificaciones aquí.** No encontré en el código leído ninguna preferencia de notificaciones (la búsqueda de «preferenc» solo da `display-mode.tsx`): hoy «notificaciones» es solo la bandeja `/avisos`. Si la gente espera elegir qué le avisan, la app no lo ofrece y tampoco lo dice.
- Los datos propios ya tienen ruta desde `main`: Más → «Tu cuenta» → «Mis datos» (`/completar-perfil`); no está en Configuración ni en la barra lateral. Cambio de contraseña: queda por verificar si existe una ruta desde dentro de la sesión (`actualizar-clave` y `recuperar` son páginas públicas).

### U7 · Avisos: acciones que no son de avisos — P3
Junto a «Marcar todo como leído» hay «**Agregar a mi calendario**» (`avisos/page.tsx:138-146`), que descarga un archivo `.ics` de **asignaciones**, no de avisos. El texto no dice que descarga un archivo ni qué incluye. El vacío («Todavía no tenés avisos… te avisamos acá») está bien resuelto.

### U8 · Mi feedback: lenguaje de sistema y aviso fijo — P2
- Subtítulo: «a partir de diez minutos del **cierre efectivo** de una reunión» (`feedback/page.tsx:37-40`): término interno.
- Vacío: «No hace falta mantener esta página abierta: los avisos se generan **desde el servidor**» (`:68-71`): detalle técnico para un voluntario.
- El aviso de privacidad (`:60-64`) se muestra **siempre**, incluso sin ninguna solicitud, y repite lo que ya dice el mensaje de éxito.
- El vínculo para administradores dice «Panel de feedback» (`:43`) y la página se titula «Feedback del equipo».

### U9 · Nombres del menú que no coinciden con el título — P3
| Menú | Título de la página |
|---|---|
| Biblioteca de canciones | Canciones |
| Mi disponibilidad | Disponibilidad |
| En vivo | Modo en vivo |
| Administración | Accesos al equipo |
| Inicio / Mi espacio | Inicio |
Además, «**Cronograma**» nombra a la colección de reuniones y al programa de una reunión («Ver cronograma»); ya estaba señalado en `docs/investigacion/crono-us/07` (punto 2).

### U10 · «Integrante» y «Solo ver» — P3
«Integrante» es un nombre provisorio (`STATUS.md`). En Mi área puede aparecer además una píldora «Solo ver» (`mi-area/page.tsx:83-89`) para el nivel `viewer`, que ya no se ofrece como opción.

### Lo que está bien (conservar)
- Vacíos con explicación y siguiente paso en Avisos y Disponibilidad.
- Mensajes `role="status"` / `role="alert"` y títulos enlazados con `aria-labelledby` en las secciones de Mi área.
- El texto de Disponibilidad dice para qué sirve y quién lo verá («Quien planifica lo verá antes de asignarte»).
- Las respuestas a asignaciones se pueden dar **desde el propio aviso**.

## 3. Cuántos toques cuesta hoy llegar a cada cosa (por lectura del menú)

| Tarea | Celular | Escritorio |
|---|---|---|
| Ver mis avisos | 1 (campana) | 1 (campana) |
| Mi feedback | Más → Mi feedback (**2** toques, bajo el grupo «Personas») | 1 (barra lateral «Gente») |
| Cambiar el tema | Más → Configuración (**2** toques, bajo el grupo «Administración») | 1 (barra lateral «Cuenta») |
| Marcar días que no puedo | Más → Mi disponibilidad (**2** toques, bajo «Personas») | 1 |
| Cerrar sesión | Más → final de la página (**1**, abajo) | sin dato (U2 sin efecto) |

Estos números salen del código del menú; en la Fase 2 se miden con el celular real.

## 4. Glosario preliminar

| Término | Dónde aparece | Observación |
|---|---|---|
| área / equipo | Mi área, Equipo del área, Personas y equipos, Contenido de tu equipo | Misma entidad, dos palabras (U4) |
| cobertura | Subtítulo de Mi área, Matriz de cobertura | Concepto de coordinación (Programa, antes Producción); confunde en Mi área (U5) |
| necesarias / opcionales | Tareas del área | Sin definición en pantalla |
| cierre efectivo | Mi feedback | Interno (U8) |
| Integrante / Colabora / Solo ve / Solo ver | Roles | Varios nombres para dos niveles (U10) |
| cronograma | Menú y programa | Doble sentido (U9) |
| Mi espacio / Inicio | Encabezado, Más, menú | Un destino, tres nombres (U1) |
La pasada completa del glosario incluye el editor, el modo en vivo y Administración, aún sin leer.

## 5. Qué se confirma en la Fase 2 y la Fase 3

1. **Celular 375×812 y escritorio 1280×800, con cada rol:** densidad medida de Inicio, Mi área, Configuración, Avisos, Feedback y Disponibilidad (scroll, controles, palabras sobre el pliegue).
2. **Cinco segundos:** Inicio, Mi área y Configuración con 3 a 5 voluntarios.
3. **Tareas sin pistas:** «cambiá el tema», «cerrá sesión», «fijate si tenés avisos», «dejá tu feedback», «marcá que el 15 no estás», «marcá tu área como lista», «cambiá a otra reunión en Mi área».
4. **Prueba de ubicación:** dónde buscaría cada cosa en el menú, por rol y por dispositivo.
5. **Glosario:** «señalá qué es un área y qué es un equipo».

## 6. Límites de este informe

- Es una **revisión experta del código**, no una prueba con personas: no reemplaza las pruebas de la Fase 3.
- No vi renderizado, colores, jerarquía visual ni tamaño real de los controles.
- Los puntajes de severidad son provisorios hasta confirmar con dispositivo y voluntarios.
- Las «direcciones posibles» no son una propuesta cerrada: cualquier renombre o reorganización requiere decisión del propietario y no se tocó nada.
