# Plan: UI en el celular (construcción de lo elegido el 24/11/2026)

**Origen:** los cuatro wireframes [parte 1](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-ui-celular-2026-11-20.html), [parte 2](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-ui-celular-2-2026-11-20.html), [parte 3](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-ui-celular-3-2026-11-20.html) y [parte 4](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-ui-celular-4-2026-11-20.html). Cada pantalla tiene un cartel «Decisión» que dice qué quedó (Mi propuesta o Mezcla) y cada archivo termina con el resumen. Los pendientes sueltos están en [PENDIENTES.md](../PENDIENTES.md), sección «UI en el celular: lo elegido el 24/11/2026».

**Estado al 21/12/2026:** construido y fusionado. Las fases 0 a 7 entraron en `main` con los PR #251 (0 y 1), #253 (2), #254 (3), #255 (4), #256 (5a), #257 (5b), #258 (5c), #259 (6) y #260 (7). Lo que queda abierto es la prueba a mano, en [CHECKLIST-PRUEBAS-UI-CELULAR.md](CHECKLIST-PRUEBAS-UI-CELULAR.md) y lo anotado en [PENDIENTES.md](../PENDIENTES.md). ~~Nada de esto está construido.~~ Eran **39 pantallas** en 8 fases; el orden lo aprobó el propietario el 24/11/2026.

**Cómo se usa este plan:** cada fase es una rama y un PR. Antes de empezar una fase, leer el cartel «Decisión» de cada pantalla en el HTML. Al terminarla: tachar en `PENDIENTES.md`, anotar en `STATUS.md` y registrar la pantalla en `DESIGN.md` en el mismo cambio (sin esto no se documenta como vigente).

## Decisiones cerradas

- **«Ver todo» de «Para vos»** pasa a «Ver los N pendientes ›» y abre una lista con todo lo de «Para vos», sin el tope de 3. Hoy va a Respuestas, que solo tiene Confirmar, Disponibilidad y Feedback; deja afuera tareas, programa e invitaciones (`src/app/(interno)/inicio/page.tsx`). Cambia lo aprobado el 16/11/2026.
- **Menú ⋮ de En vivo** (al lado de «Siguiente»): todos ven «Enviar mensaje» y «Ver indicación del bloque»; Programa y Admin, además, «Ceder el control» e «Interrumpir jornada». Todo eso existe hoy. «Saltar esta actividad» y «Cambiar la duración» **no existen** (los comandos de En vivo son iniciar, siguiente, siguiente parte, finalizar bloque y cerrar) y quedan afuera de esta tanda.
- **Voz principal por canción** sí; **hora por canción** no.
- **La duración** deja de editarse en la fila; queda como texto y se edita en el detalle.
- **En las maquetas no se escribe quién pidió algo** (por ejemplo, sin «Te lo pidió…»).

## Reglas para todas las fases

- Colores solo en `src/app/tokens.css`; cada fase respeta `tests/design-tokens.test.ts`.
- Migraciones aditivas y nunca editar una ya versionada. Cualquier cambio de datos pasa por el agente `rls-reviewer` antes de fusionar, y **no se aplica a un Supabase real sin pedir el OK**.
- Hay que correr `npm run build` antes de fusionar (las exportaciones de `"use server"` deben ser funciones asíncronas).
- No usar `prettier --write` sobre `globals.css`; editar el CSS en bloques mínimos y revisar `git diff --stat`.
- Cada fase termina con `npm run check`. Lo que se ve distinto se prueba en el navegador a 390 px, oscuro y claro, y lo de En vivo y autenticación también en el teléfono.
- Cortar el trabajo en unidades de unas 400 líneas con sus pruebas y documentación.

## Fases

### Fase 0: piezas comunes — **hecha el 24/11/2026** (rama `claude/ui-celular-fase-0-1-ce53c5`, fusionada en #251)
Fila tocable entera con flecha, recuadro de fecha («Dom 22»), chips de estado semánticos (amarillo pendiente, rojo vencido o no puede, verde confirmado) y tarjeta de pedido. Primero se verifica qué existe en `src/components` y `globals.css` para reutilizarlo, y solo se crea lo que falte.
**Riesgo:** ninguno. **Se hace primero porque las fases siguientes lo reutilizan.**

### Fase 1: lo más visible y barato — **hecha el 24/11/2026** (misma rama, fusionada en #251)
- Parte 1: **7 Cobertura › Puestos** (colores semánticos, una sola tarjeta, «Para atender» en filas), **3 Respuestas › Confirmar** («Confirmar» principal y más ancho, los tres botones en una fila, historial plegado; cambia lo aprobado el 17/11), **1 Inicio** (filas tocables, fecha una sola vez, barra de progreso con relleno).
- Parte 2: **1 Inicio del integrante** (sin «Te lo pidió…», con «Tus próximas fechas» en recuadro con el día) y **2 Inicio del responsable**.
- **La lista de pendientes** de «Ver todo».
**Riesgo:** ninguno (solo presentación y una lista). Cambia un acceso aprobado (el destino de «Ver todo»).

### Fase 2: calendario, editor y personas de la reunión — **hecha el 24/11/2026** (rama `claude/ui-celular-fase-2-d2997f`, fusionada en #253)
- Parte 1: **2 Calendario** (mezcla: grilla dentro de una tarjeta, leyenda a la vista, día elegido con ficha, «Ver todas»; «Crear reunión» solo para quien puede crearla), **4 Editor** (un solo estado de guardado, «Publicar» principal solo con cambios sin publicar, duración como texto) y **6 Personas de la reunión** (resumen con chip rojo si hay un crítico y «+ Asignar persona» al pie, solo para quien puede asignar).
**Riesgo:** ninguno. **Se prueba en el teléfono** que el arrastre de filas siga siendo descubrible sin agarradera visible.

### Fase 3: voz principal por canción (hecha 24/11/2026, rama `claude/ui-celular-fase-3-25456c`, fusionada en #254)
- Migración aditiva: columna nueva en `block_songs` (hoy solo tiene bloque, canción y orden). Se muestra en el bloque abierto del editor (parte 1, pantalla 5, mezcla sin hora) y queda lista para En vivo.
**Riesgo:** datos nuevos (columna con RLS); `rls-reviewer` obligatorio y OK del propietario antes de aplicar a producción. **Se prueba** que el acordeón no impida reordenar filas.

### Fase 4: En vivo — **hecha el 24/11/2026** (rama `claude/ui-celular-fase-4-1612a1`, fusionada en #255)
- Parte 2: **8 Consola de Programa** (mezcla: «Sigue» separado de «Después», con todo el subbloque, canciones con su voz principal y el responsable; menú ⋮ al lado de «Siguiente») y **9 vista del integrante**.
- Parte 3: **4 Sin conexión** con **«Reintentar conexión»** (botón nuevo que vuelve a consultar el estado de la reunión).
**Riesgo:** es lo que se usa el domingo; hay que probar con dos teléfonos y con la conexión cortada. «Sigue» muestra la voz principal solo si la Fase 3 ya está.

### Fase 5: el resto de la app (casi todo estilo)
**5a hecha el 24/11/2026** (rama `claude/ui-celular-fase-5a-e8c763`, fusionada en #256): pantallas 3, 4, 5, 6 y 7 de la parte 2. **5b hecha el 24/11/2026** (rama `claude/ui-celular-fase-5b-6243df`, fusionada en #257): pantallas 10 (Notas), 11 (Pedidos), 12 (Canciones) y 13 (Contenidos). **5c hecha el 24/11/2026** (rama `claude/ui-celular-fase-5c-5bf606`, sin push): pantallas 14 (Historial), 15 (Agenda pública), 16 (Cerrar sesión) y 17 (404 / sin acceso). Con esto la Fase 5 está completa.
- Parte 2: **3 Mi equipo, 4 Más, 5 Personas** (mezcla), **6 Equipos, integrantes y funciones, 7 Mi cuenta, 10 Notas, 11 Pedidos, 12 Canciones** (mezcla), **13 Contenidos, 14 Historial, 15 Agenda pública, 16 Cerrar sesión y 17 404**.
**Riesgo:** bajo. Se parte en dos o tres PR por afinidad (Más y personas; Notas, Pedidos, Canciones y Contenidos; sesión, agenda y 404).

### Fase 6: avisos, disponibilidad, plantillas, invitaciones y cierre — **hecha el 24/11/2026** (rama `claude/ui-celular-fase-6-9641b0`, fusionada en #259)
- Parte 3: **1 Avisos** (agrupados por reunión), **2 Disponibilidad** (calendario para tocar los días, según el cartel «Decisión» del wireframe; la parte de consultar por función y días que puedo ya viene en `feat/disponibilidad-con-funcion`, coordinar), **5 Invitaciones a equipos** (mezcla: tarjeta de pedido más lista), **6 Tipos y plantillas** y **7 Cierre de la reunión** (mezcla: recap).
**Riesgo:** el recap necesita datos que hoy no se agrupan en esa pantalla (desvíos y pendientes); hay que definir la consulta antes de dibujar la pantalla final. **Resuelto:** se arma con `get_live_snapshot` y `list_team_notes`, sin migración. Disponibilidad siguió el cartel «Decisión» (calendario); coordinar con `feat/disponibilidad-con-funcion`.

### Fase 7: registro, ingreso y cuenta (toca autenticación) — **hecha el 24/11/2026** (rama `claude/ui-celular-fase-7-b938d0`, fusionada en #260)
- Parte 3: **3 Registro** y **8 Ingresar en dos pasos** (mezcla: primero el correo, después la contraseña; Google como botón principal).
- Parte 4: las siete pantallas de cuenta y contraseña (Mi propuesta).
**Riesgo alto** (autenticación): verificación independiente al final y prueba con una cuenta de verdad en el teléfono. Antes de prometer «te avisamos por correo» en Registro, verificar que hoy se envía ese correo al aprobar la cuenta. Va última porque un error acá bloquea el ingreso.

## Qué queda afuera de esta tanda

- «Saltar esta actividad» y «Cambiar la duración» en En vivo.
- La hora por canción.
- «Confirmar» desde Inicio y confirmar todos los puestos de una reunión de una vez (eran de las mezclas no elegidas).
- Cobertura «por equipo» con dona.

## Cómo seguimos

1. Fase 0 y Fase 1 en una rama aparte, con el documento de tareas `odd/tasks/ui-celular-fase-1.md`.
2. Al cerrar cada fase se vuelve a este archivo: se marca la fase como hecha y se anota el PR.
