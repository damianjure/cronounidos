# Plan: armar la reunión con menos toques

Auditoría y plan del 12/12/2026 sobre la persona que crea, arma y edita reuniones (Coordinación y Administración). Está escrito para retomarlo en una sesión nueva sin el chat anterior.

**Estado al 21/12/2026:** casi todo construido y en producción: etapa 1 (#420, #422, migraciones `20270122100000` a `20270124100000` y `20270123100000` aplicadas), etapa 2 (#423, `20270125100000` aplicada), etapa 3 menos «Ocupada» y etapa 4. Todas las decisiones de «A decidir» están cerradas. Sigue abierto: el recorrido a 360 px con toques medidos (etapa 0; se junta con la etapa 7 de [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md), que es el único lugar para la prueba con personas), qué ve la persona de un borrador, crear varias fechas de una vez y «Ocupada» en otro equipo.

**Pedido original del propietario (12/12/2026):**

> Quiero que nos centremos en la persona que arma, crea y edita las reuniones. Quiero que lo veas, cómo es el primer inicio, revisa otras aplicaciones, cómo se le muestra a la persona lo que tiene que hacer y hace una auditoría de cuántos toques tiene que hacer para cargar la reunión, primera reunión. Si es demasiado, si está bien, si es claro, eh revisa otras aplicaciones a ver cómo funcionan también. La carga de personas, la carga de equipos, también mirá la parte esa de que carguen automáticamente los que ya habían definido estar en el día propuesto, usar plantillas ya armadas, crear plantillas nuevas, revisar el flujo completo.

## Qué se verificó y cómo

| Cosa | Cómo se sabe |
|---|---|
| Carga automática (hallazgo 1) | **Ejecutado** en PGlite con todas las migraciones |
| «Duplicar» y confirmaciones (hallazgo 2) | **Ejecutado** (prueba del anexo, falla como se esperaba) |
| Hallazgos 3 a 7 | Leídos en el código |
| Toques | Estimados desde el código, no medidos en pantalla |
| Recorrido en pantalla por rol | **No hecho** |

Código leído en `e1bd1b2`. Los números de línea pueden correrse: buscar por nombre.

## Toques hoy

Ejemplo: 5 equipos, 8 actividades, 10 puestos, 10 personas. Se cuenta 1 por tocar un botón o completar un campo, 2 por elegir en una lista y 3 por elegir una fecha.

| Tramo | Primera, en blanco | Semanal, con plantilla |
|---|---|---|
| Crear la reunión | 11 | 13 |
| Actividades y duración | 24 | 0 |
| Agregar los puestos | 51 | 1 (entrar a «Personas») |
| Asignar 10 personas (5 cada una) | 50 | 50 |
| Publicar | 3 | 3 |
| **Total** | **unos 139** | **unos 67** |

- Si la iglesia arranca vacía se suman unos 100: cada función y cada persona se carga de a una.
- Duplicar una reunión lleva unos 12, pero obliga a corregir título y fecha a mano.
- **Meta propuesta:** 5 a 10 toques para la reunión semanal.
- **Ojo (investigación del 12/12):** con las etapas 1 a 3 quedarían unos 27 (estimado) si nadie dijo «puedo» antes. Para llegar a la meta, «Copiar la anterior» tendría que traer a las personas (ver «A decidir», punto 5).

## Hallazgos

### 1. La carga automática depende del orden (grave, comprobado)

| Caso | Resultado |
|---|---|
| La reunión y el puesto existen; después la persona dice «puedo» | Queda asignada y confirmada |
| Dice «puedo» y después se crea la reunión con plantilla | Nadie asignado |
| Se consulta desde una reunión habitual, dice «puedo» y se crea desde esa habitual | La respuesta se vincula, nadie asignado |
| Se toca «Reintentar carga» | Nadie asignado |
| La persona ofreció el día por su cuenta («Días que puedo») | Nadie asignado |

- La única asignación automática está dentro de `respond_availability` (`supabase/migrations/20261214090000_availability_function.sql`).
- Al crear, `link_availability_to_meeting` y `create_meeting_from_base` (`20261125120000`, `20261125125000`) solo completan `meeting_id`. `retry_availability_link` (`20261124185000`) hace lo mismo.
- Si después se asigna a mano a quien dijo «puedo», el disparador `confirm_if_available` (`20261115090000`) sí lo deja confirmado.
- Los textos prometen más de lo que pasa: «sin cargar en la reunión» y «Reintentar carga» en `src/app/(interno)/cronograma/[id]/personas/page.tsx`.

### 2. Cambiar la fecha deja confirmado a quien dijo «puedo» para otro día (grave, comprobado)

- `duplicateMeeting` se llama con la fecha de la reunión original (`src/components/editor/meeting-editor.tsx`) y «Responsables» viene marcado (`defaultCopyOptions` en `src/lib/editor/model.ts`).
- `duplicate_editor_meeting` inserta la asignación «pendiente», pero `confirm_if_available` mira la fecha de la copia, que todavía es la vieja: si esa persona había dicho «puedo», quedaría confirmada.
- No se encontró nada que vuelva la asignación a «pendiente» al cambiar la fecha.
- Contradice la regla de `AGENTS.md`: al duplicar, las confirmaciones se reinician a pendiente.
- **No es solo de «Duplicar»** (comprobado): al publicar un cambio de fecha en una reunión cualquiera, la asignación sigue «confirmada» en el día nuevo. La fecha cambia recién al publicar (`publish_revision`), y ahí no se tocan las asignaciones.

### 3. La reunión habitual solo trae la hora

- `meeting_bases` guarda nombre, días y hora. No guarda título, equipos, tipo ni plantilla (`20261125110000`).
- `chooseBase` en `src/components/editor/new-meeting-form.tsx` completa solo la hora.
- Faltan cosas ya decididas el 25/11/2026 (`docs/DECISIONS.md`, «Crear una reunión en 3 preguntas»): cuatro tarjetas de partida, «Copiar la anterior», próxima fecha completa y equipos marcados de antemano.

### 4. Asignar lleva 5 toques por persona

En `src/components/meeting/positions-team.tsx`: «Asignar», abrir la lista, elegir, tildar «Confirmo la asignación en pendiente» y «Guardar asignación». La casilla es obligatoria y no aporta. El motivo de «no disponible» se muestra siempre, aunque la persona pueda.

### 5. Los equipos elegidos al crear no llegan a «Personas»

- Se guardan en `meeting_teams`, pero `get_meeting_staffing` no los lee: «Personas» no distingue los elegidos.
- `createMeeting` rechaza «Repetir cada semana» con equipos y también con reunión habitual (lo segundo ya está en `PENDIENTES.md`).

### 6. Las plantillas están escondidas

- Solo se crean desde «Más acciones» de una reunión ya guardada. «Ajustes de reuniones» no ofrece crear una.
- No guardan los equipos elegidos. Sí guardan actividades y puestos.
- No se encontró ninguna plantilla de ejemplo para una iglesia nueva.

### 7. El primer inicio guía poco

- Admin tiene «Primeros pasos» (`src/lib/onboarding.ts`), pero plegado y debajo de todo, en «Después».
- «Definir los roles» se da por hecho con un solo rol cargado.
- Coordinación ve «Preparar una reunión», sin los pasos que siguen (`personalSteps` no los incluye).
- Con la lista de reuniones vacía, quien puede crear ve el botón «Ver historial» (`src/app/(interno)/cronograma/page.tsx`).

### Lo que está bien

- El campo rápido de actividades (#409): un toque por actividad conocida.
- El diálogo de publicar: informa y no bloquea.
- Los equipos sin puestos ya se ven en «Personas» (#358).

## Cómo lo hacen otras

| Aplicación | Qué hace | Fuente |
|---|---|---|
| Planning Center, primer uso | Asistente de 3 pasos: nombre, horario y equipos. Propone el domingo siguiente y sugiere equipos con puestos de ejemplo | [Página leída](https://www.planningcenter.com/blog/2018/07/service-type-wizard) |
| Planning Center, cada semana | Crea varias fechas juntas, con una plantilla por fecha, y copia los horarios de la última | [Página leída](https://www.planningcenter.com/blog/adding-plans-supersized) |
| Planning Center, personas | Llena los puestos según disponibilidad y última vez que sirvió; se puede deshacer | [Página leída](https://help.planningcenter.com/en/142881-auto-schedule-your-team.html) |
| Planning Center, cambiar la fecha | Casilla para devolver a todos a pendiente; quien rechazó sigue rechazado | [Página leída](https://help.planningcenter.com/en/139460-reschedule-your-plans.html) |
| OnStage | Desde plantilla solo se pone la fecha; duplicar copia personas y las vuelve a invitar al publicar | [Página leída](https://help.getonstage.app/planning-and-schedule/events-duplicate/) |
| Tecnoiglesia | Asistente de 8 pasos; la plantilla no cargaba las actividades | `docs/referencias/tecnoiglesia/IDEA.md` |
| Nielsen Norman | Pantalla vacía: decir qué va ahí y poner el botón de la tarea principal | [Página leída](https://www.nngroup.com/articles/empty-state-interface-design/) |

Elvanto y ChurchSuite: sus páginas de ayuda no abrieron; no se usan como referencia. Detalle, fuentes y lo que no se pudo verificar: [investigación](referencias/investigacion-carga-reuniones.md) (12/12/2026, sin probar las apps).

## Etapas

Una etapa por vez, cada una con su PR. Las que cambian una pantalla llevan antes la Revisión de flujo, boceto y tabla de textos, con aprobación del propietario.

### Etapa 0 · Cerrar las dudas
- [x] Correr la prueba del anexo y anotar el resultado en el hallazgo 2.
- [ ] Recorrer la app a 360 px como Admin y Coordinación, con una iglesia vacía y con una cargada, y reemplazar los toques estimados por los medidos. Preguntar antes si se activa el vigía. _(Abierto al 21/12/2026; se hace junto con la etapa 7 de [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md), la prueba con personas: no repetirla acá.)_

### Etapa 1 · Carga automática y «Duplicar»
- [x] Al crear una reunión (en blanco con puestos, con plantilla o desde una habitual) y al agregar un puesto, asignar a quienes ya dijeron «puedo».
- [x] Reusar la regla que ya tiene `respond_availability`, en una sola función compartida: función pedida o principal, puesto libre, sin cruce, sin ausencia cargada y sin pisar una elección manual.
- [x] «Reintentar carga» hace lo mismo, o cambia su texto.
- [x] Decir en «Personas» cuántos se cargaron solos.
- [x] Al duplicar, pedir la fecha antes de copiar (cambio de pantalla).
- [x] Al publicar un cambio de fecha, los confirmados vuelven a pendiente; la copia trae a las personas en pendiente, salvo quien dijo «puedo» (`20270122100000` y `20270122110000`, aplicadas en producción el 12/12/2026). Los ensayos de equipo no cargan a nadie.
- [x] Al mover la fecha, que el diálogo de publicar y el aviso digan que hay que **confirmar de nuevo** (cambio de pantalla: boceto y textos antes).
- [x] Tras la carga automática, «Se cargaron N personas» con **Deshacer** (tanda 3, #422, migración `20270124100000` aplicada).
- [ ] Antes de la carga automática, comprobar qué ve la persona de un borrador (en el código, los avisos salen solo con la reunión publicada).
- [x] Arreglos de la carga (12/12/2026, #420, `20270123100000` aplicada en producción): errores reales a la vista; borrar una ausencia carga solo; al copiar a otra fecha, quien está ocupado a esa hora no entra, y al mover no se confirma; un «puedo» para la fecha de un borrador espera a que se publique.
- **Límite:** solo se carga a quien dijo «puedo»; elegir personas solas sigue congelado.
- **Listo cuando:** los cuatro casos sin asignar de la tabla del hallazgo 1 tienen una prueba (el de días ofrecidos según lo que se decida) y la copia con fecha nueva no trae a nadie confirmado por la fecha vieja.
- **Riesgo alto:** asignaciones, permisos y concurrencia. Migración nueva, `rls-reviewer`, verificador independiente y OK del propietario antes de aplicarla en producción.

### Etapa 2 · Reunión habitual completa
- [x] La habitual guarda también título, tipo, plantilla y equipos (migración aditiva).
- [x] «Nueva reunión» con las tarjetas decididas el 25/11, próxima fecha propuesta y equipos marcados.
- [x] «Copiar la anterior» pide solo la fecha. Trae a las personas en pendiente; quien dijo «puedo» para ese día entra confirmado (la regla ya está; falta pedir la fecha antes de copiar).
- [ ] Idea para después: crear varias fechas de una vez (el mes), cada una con su plantilla.
- [x] «Repetir cada semana» acepta equipos y reunión habitual.
- [x] «Personas» muestra primero los equipos elegidos.
- Construido el 12/12/2026 (tanda 4, #423, migración `20270125100000` aplicada). «Copiar la anterior» pide fecha, hora y título, como el boceto aprobado.
- **Listo cuando:** crear la reunión semanal desde una habitual lleva 3 toques o menos, sin contar publicar.

### Etapa 3 · Asignar en 3 toques
Aprobada el 12/12/2026 con confirmación (reemplaza la idea de 2 toques). Maqueta y detalle: [wireframes/asignar-2-toques](wireframes/asignar-2-toques/README.md).
- [x] Tocar el puesto, tocar la persona y confirmar, con quienes pueden primero.
- [x] «Última vez» en la fila de cada persona.
- [x] Sacar la casilla obligatoria; el motivo aparece solo si la persona no está disponible.
- [ ] «Ocupada» en otro equipo a esa hora y aviso al responsable por excepción: piden cambios en la base, a decidir.

### Etapa 4 · Primer inicio y plantillas
- [x] Pasos a la vista mientras falte lo básico, para Admin y para Coordinación, según lo que cada uno puede hacer.
- [x] Propuesto: tarjeta de primera reunión con el próximo domingo y la hora ya puestos, estado de cada paso y «terminar después».
- [x] Plantilla de ejemplo «Culto dominical», con actividades y puestos editables.
- [x] Crear una plantilla desde «Ajustes de reuniones».
- [x] Cargar varias personas y varias funciones juntas.
- [x] Lista vacía: «Crear reunión» como botón principal.
- **Listo cuando:** una iglesia vacía llega a su primera reunión publicada sin buscar en menús.

## Cronograma publicado (aprobado el 12/12/2026, aparte de estas etapas)

Hora de fin y duración, responsable en cada fila, «♪ N canciones» y «N paralelas». El boceto y la construcción los lleva la sesión «Investigar cómo otras apps cargan reuniones» (`docs/wireframes/cronograma-publicado/` en su rama).

## A decidir por el propietario

Preguntar de a una, al llegar a la etapa.

1. ~~Si dos personas dijeron «puedo» para el mismo puesto, ¿quién entra?~~ **Decidido 12/12/2026:** quien contestó primero; la otra queda a la vista como disponible.
2. ~~Quien ofreció el día por su cuenta, ¿entra confirmado o pendiente?~~ **Decidido 12/12/2026:** en pendiente (`20270122120000`).
3. ~~**Etapa 4:** ¿qué actividades y puestos lleva «Culto dominical»?~~ **Decidido 13/12/2026:** lo de [la maqueta aprobada](wireframes/tanda-5-primer-inicio/README.md).
4. ~~Al mover una reunión de fecha, ¿qué pasa con los confirmados?~~ **Decidido 12/12/2026:** todos vuelven a pendiente.
5. ~~¿«Copiar la anterior» trae a las personas?~~ **Decidido 12/12/2026:** sí, en pendiente; quien ya había dicho «puedo» para el día nuevo entra cargado (confirmado). 
6. ~~Si la copiada no contestó y otra persona ya dijo «puedo» para el mismo puesto, ¿quién entra?~~ **Decidido 12/12/2026:** la que dijo «puedo», en lugar de la copiada.

## Cómo arrancar la sesión nueva

1. Leer `AGENTS.md`, `CLAUDE.md`, `docs/STATUS.md`, este archivo y, antes de tocar pantallas, `DESIGN.md`.
2. `git fetch` y partir de `origin/main`.
3. `node scripts/mapa/check.mjs <términos>` antes de proponer.
4. Empezar por la etapa 0 y seguir con la 1.
5. Respetar el turno de la máquina: si el aviso dice que hay otra tarea pesada, esperar; nunca `# solape-ok`.

## Anexo: prueba de «Duplicar»

Está en `tests/integration/date-change-confirmations.test.ts`; correr `npx vitest run` sobre ese archivo. Expresa lo que debería pasar: **falla hoy** y sirve de prueba inicial para la etapa 1.

```ts
import { expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";
type Snap = {
  meetingId: string;
  version: number;
  metadata: Record<string, unknown>;
  blocks: unknown[];
};
it("a copy moved to another date keeps nobody confirmed", async () => {
  const x = await e18World();
  const guitar = id(810),
    tpl = id(811);
  await x.w.db.exec(`
   insert into public.roles(id,org_id,team_id,name) values('${guitar}','${org}','${x.teams.music}','Guitarra');
   insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.music}','${P.musicCollab}','${guitar}');
   insert into public.meeting_templates(id,org_id,name,definition_json) values('${tpl}','${org}','Domingo','{"blocks":[],"requiredPositions":[{"teamId":"${x.teams.music}","roleId":"${guitar}","priority":"critical","quantity":1}]}');`);
  await x.w.as(
    U.musicCollab,
    `select public.set_primary_function('${x.teams.music}','${P.musicCollab}','${guitar}')`,
  );
  const days = (
    await x.w.db.query<{ a: string; b: string }>(
      `select (current_date+30)::text a,(current_date+37)::text b`,
    )
  ).rows[0];
  const meta = (d: string) =>
    JSON.stringify({
      title: "T",
      date: d,
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    });
  const one = async (sql: string) =>
    ((await x.w.as(U.programResp, sql)).rows[0] as { s: Snap }).s;
  const heads = async (m: string) =>
    (
      await x.w.db.query(
        `select a.status::text, m.date::text from public.assignments a join public.meetings m on m.id=a.meeting_id where a.meeting_id='${m}' and a.replaced_by_id is null`,
      )
    ).rows;
  const s = await one(
    `select public.create_editor_meeting('${org}','${meta(days.a)}'::jsonb,'${tpl}') s`,
  );
  await x.w.as(
    U.musicResp,
    `select public.request_availability('${x.teams.music}',array['${days.a}']::date[])`,
  );
  await x.w.as(
    U.musicCollab,
    `select public.respond_availability('${x.teams.music}','${days.a}','can')`,
  );
  expect(await heads(s.meetingId)).toMatchObject([{ status: "confirmed" }]);
  const opts = `'{"structure":true,"responsibles":true,"songs":true,"announcements":true,"notes":true,"resources":true}'::jsonb`;
  const c = await one(
    `select public.duplicate_editor_meeting('${s.meetingId}','${meta(days.a)}'::jsonb,${opts}) s`,
  );
  await one(
    `select public.publish_editor_snapshot('${c.meetingId}',${c.version},'${meta(days.b)}'::jsonb,'${JSON.stringify(c.blocks)}'::jsonb) s`,
  );
  expect(await heads(c.meetingId)).toMatchObject([
    { status: "pending", date: days.b },
  ]);
  await x.w.db.close();
});
```

Para el hallazgo 1 sirve el mismo armado: pedir disponibilidad con `request_availability`, contestar «can» con `respond_availability` y recién después crear la reunión con `create_editor_meeting` y la plantilla. Hoy `assignments` queda vacío.
