# Plan: gestión de personas con menos toques

**Estado al 21/12/2026:** cerrado. Las siete tandas se publicaron juntas en #437 (13/12/2026) y sus migraciones `20270126100000` a `20270131100000` se aplicaron al Supabase real ese día. Lo que queda abierto no es de este plan: las notificaciones al celular (el correo ya está, ver abajo) y los ítems sueltos de [PENDIENTES.md](PENDIENTES.md).

Origen: auditoría de la gestión de personas por rol (Administración, Programa, Responsable de equipo, Integrante), 13/12/2026. Hallazgos comprobados contra `main` (`5bdd263`) leyendo el código; los toques son de lectura, no medidos en pantalla. Lo que ya resolvió [PLAN-ARMAR-REUNION.md](PLAN-ARMAR-REUNION.md) (duplicar con fecha, «Copiar la anterior», asignar en 3 toques, «Última vez», cargar varias personas) no se repite acá.

Regla del plan: cada cambio mejora un toque o una duda real de una persona. Nada de mecanismos nuevos donde alcanza reusar uno que ya existe.

## Pendiente prioritario, fuera de este plan

**Avisos fuera de la app.** ~~Hoy asignar, cambiar, sacar a alguien o que alguien se baje solo se ve abriendo la app (no hay correo ni notificación del celular).~~ El **correo** ya está construido (etapa 6 de [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md), #441; «alguien se bajó» llega solo al Responsable con `20270218100000`; plantillas de marca en #557). Decisión del propietario, 13/12/2026: el celular (notificaciones) va después y sigue sin construir; ver [PENDIENTES.md](PENDIENTES.md).

## Tandas

Cada tanda: boceto de antes y después para el OK del propietario cuando cambia una pantalla, construcción, pruebas, medición a 360 px claro y oscuro (`scripts/medir-aire.mjs`) y las tres reglas con todos los roles. Migraciones solo aditivas.

### Tanda 1 · Reemplazar en dos toques (Programa y Responsable)

Problema: alguien se baja y quien planifica tarda unos 8 toques en reemplazarlo, sin ayuda.

- [x] El aviso de baja (`planner_unavailable_response`) lleva al puesto, no a la página entera (`noticeLink` en `src/lib/notifications/model.ts`, `notice-inbox.tsx:239`), con la hoja de asignar ya abierta.
- [x] La lista de reemplazo en vivo (`positions-replacements.tsx`) usa la misma lista que asignar (`src/lib/staffing/assign-list.ts`: «Pueden / Sin respuesta / No pueden» y «Última vez»), en vez de nombres sueltos.
- [x] Al copiar una reunión, decir qué puestos quedaron libres y por qué («Ana no puede ese día», «Juan está en otra reunión»). Hoy quedan libres sin aviso (`20270123100000`).

Meta: del aviso al reemplazo en 3 toques. Observado en local a 360 px el 13/12/2026 (aviso → persona → «Asignar a …»); pantallas aprobadas por el propietario el 13/12/2026. Migración: `20270126100000_copy_left_free.sql`, aplicada al Supabase real el 13/12/2026 (#437).

### Tanda 2 · Repartir mejor

Problema: la lista no muestra cuánto sirvió cada uno; a igualdad gana el abecedario.

- [x] En la fila de cada persona, junto a «Última vez», «N veces este mes» (mismo dato que ya lee `board.ts:117-175`).
- [x] Dentro de cada grupo, primero quien sirvió menos en el último mes; después el nombre.

«Este mes» son los 30 días anteriores a la reunión (no el mes calendario, que dejaría a todos en cero el día 1), sobre las reuniones confirmadas de ese equipo. Observado en local a 360 px, claro y oscuro, y aprobado por el propietario el 13/12/2026.

### Tanda 3 · Cruces a la vista

Problema: poner a alguien en dos reuniones a la misma hora se ve solo en un pliegue.

- [x] Al asignar, si la persona ya está en otra reunión a esa hora, decirlo en el mensaje de guardado (`staffPosition`, `src/lib/staffing-actions.ts`), con la reunión y la hora.
- [x] El diálogo de publicar cuenta también los cruces (`publish-preview.ts`; ya cuenta vacíos y por confirmar).

Construida el 13/12/2026 en la rama `feat/cruces-a-la-vista`, ya fusionada en #437 (el propietario aprobó el formato del diálogo de publicar, que pasa a lista «Para revisar» y líneas cortas; y el texto del aviso al asignar; migración `20270127100000`, publicada y aplicada el 13/12/2026 con #437).

### Tanda 4 · El integrante responde como quiere

- [x] «Aún no lo sé» como tercera respuesta (el estado y sus recordatorios ya existen; falta el botón).
- [x] «Ya no puedo» en Inicio y en «Te toca» para lo ya confirmado (hoy solo en «Respuestas › Ya respondidas»).
- [x] Después de «No puedo», seguir ofreciendo «Proponer reemplazo» (`avisos/page.tsx:75-77`).
- [x] «Cancelar pedido» en un cambio pendiente (`cancel_swap` existe y no se usa).
- [x] Aviso a quien pidió el cambio cuando se aprueba (hoy solo se avisa el rechazo; migración aditiva en `decide_swap`).

Pantallas aprobadas por el propietario el 13/12/2026. Migraciones `20270128100000`, `20270128100100` y `20270128100200`, aplicadas al Supabase real el 13/12/2026 (#437).

### Tanda 5 · Días que no puedo

- [x] Al cargar un día que choca con algo asignado, decirlo y ofrecer «Avisar que no puedo» en el mismo lugar (hoy solo se entera quien planifica).
- [x] «Quitar» un día pide confirmación (hoy borra al tocar).

### Tanda 6 · Responsable de equipo

- [x] «Consultar» a una sola persona desde su fila (`requestAvailability` ya recibe `p_people`; hoy siempre manda `null`).
- [x] Sacar del equipo a quien no tiene cuenta (`mi-area/equipo/page.tsx:511-521`, hoy sin acciones).
- [x] La ayuda de la facultad «Asignar» dice que también le van a llegar las bajas del equipo.

### Tanda 7 · Nombres que no se contradicen

- [x] «Consulta» → «Pastor» en `person-create-panel.tsx:546`.
- [x] «Accesos» → «Invitaciones» en `create-actions.ts:137` y `:151`.
- [x] ~~La campana y la tarjeta de Inicio cuentan lo mismo.~~ Sin cambios: cuentan cosas distintas (avisos sin leer y feedback sin responder). Decisión del propietario, 13/12/2026.
- [x] El menú «Avisos» (abre `/respuestas`) pasa a «Responder», y la campana (abre `/avisos`, hoy titulada «Notificaciones») queda como «Avisos» (decidido por el propietario, 13/12/2026).

Pantallas aprobadas por el propietario el 13/12/2026.

## Fuera de este plan, a propósito

- Carga por planilla (CSV): «Cargar varias» ya alcanza para una iglesia.
- Grupos fijos para asignar: «Copiar la anterior» y las formaciones (que ya cargan a quien dice «puedo») cubren el caso.
- Días que no puedo repetidos («todos los segundos domingos»): se suma si alguien lo pide.
- WhatsApp o teléfono directo al responsable: los teléfonos están ocultos a propósito; es decisión del propietario.
- Campana en tiempo real: llega junto con los avisos al celular.

## Toques, antes y meta

| Acción | Hoy | Meta |
|---|---|---|
| Del aviso de baja al reemplazo | ~8 | 3 |
| Preguntar a una persona si puede | ~9 | 2 |
| Rechazar algo ya confirmado | 4 a 5 | 2 |
| Cancelar un pedido de cambio | imposible | 2 |
| Enterarse de un cruce al asignar | abrir un pliegue | 0 |
