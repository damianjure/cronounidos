# Traspaso: indicaciones en vivo y «Te toca» (19/12/2026)

**Estado al 21/12/2026: publicado, casi cerrado.** La rama `claude/gallant-leavitt-3d7f4f` se fusionó en #547 (`98ec54b`, `41dc6c4`) y la migración `20270218121000` está en `main` y aplicada al Supabase real (comprobado el 20/12/2026 en solo lectura; ver `STATUS.md`, entrada del 19/12). Los puntos 1 a 4 y 6 de «Qué falta» están hechos según `STATUS.md` (el 5, documentos, no se cotejó contra `DECISIONS.md` y `DESIGN.md`), incluida la revisión de `rls-reviewer` (aprobada, sin bloqueantes) y la prueba en la app local a 360 px con Sonido, streaming y voz. Sin comprobar: la prueba en un celular real y `npm run verify` completo sobre ese cambio; esas dos cosas no tienen entrada propia en [PENDIENTES.md](../PENDIENTES.md).

~~**Estado:** commiteado en la rama local a pedido del propietario, como trabajo en curso y sin push. La migración quedó afuera del commit, sin seguimiento, porque el hook impide editarla una vez versionada y falta la revisión de permisos. Los 3 tests que fallaban ya están actualizados, pero su corrida no había terminado. Sin probar en la app. Nada aplicado a ninguna base.~~ (Estado del 19/12/2026, ya superado: ver arriba.)

**Dónde está:** worktree `/Users/damian/Documents/ChatGPT/Crono Unidos/.claude/worktrees/loving-brahmagupta-406796`, rama `claude/gallant-leavitt-3d7f4f`, sobre `main` en `2efa898`. ~~La rama no tiene copia en GitHub: no borrarla.~~ Ya está en GitHub y fusionada (#547); se puede borrar.

## Pedido del propietario

Después del recorrido por equipo ([informe](../auditoria-flujos/recorrido-equipos-19-12.md)) dijo: «Arreglá los tres». Son los puntos 1, 2 y 3:

1. Las indicaciones del equipo casi no se ven en vivo y desaparecen al empezar la actividad.
2. La indicación general no le llega al integrante.
3. «Te toca» no aparece durante la actividad propia.

Los puntos 1 y 2 contradicen `DECISIONS.md`, líneas 126, 134 y 144. Los demás puntos del informe no están autorizados todavía.

## Qué está escrito

- **Migración** `supabase/migrations/20270218121000_indicaciones_en_vivo_para_quien_sirve.sql`: crea `private.serves_in_live` y modifica `get_live_snapshot`.
  - La general (`liveNote`) la recibe quien opera o planifica, quien ya la ve por `private.sees_any_area` y quien tiene una asignación vigente y no rechazada en esa reunión.
  - Las de equipo (`areaIndications`, nuevo) salen de `block_indications`: se cargan en «Equipo» y nunca llegaban al vivo. Las recibe quien pasa `private.can_see_area` o está asignado con ese equipo.
  - Leer la agenda sola no abre ninguna.
- **`src/lib/live/live-notes.ts`** y **`src/components/live/live-notes.tsx`**: juntan y muestran la general, las del equipo y las de las partes sin terminar.
- **`src/lib/live/now-next.ts`** y **`src/components/live/live-follow.tsx`**: «Ahora · Te toca» con la función; indicaciones en «Ahora» y en el próximo turno.
- **`src/components/live/live-console.tsx`** («Pantalla completa»): indicaciones en «Ahora» y «Sigue» para quien no opera. En la vista escenario, la nota sigue siendo solo para quien opera.
- **`src/lib/live/model.ts`** y **`src/app/globals.css`** (`.live-notes`).
- **Tests:** nuevo `tests/live-notes.test.ts`; cambiados `tests/integration/live-snapshot-details.test.ts` y `tests/live.test.ts`.

## Comprobado

Última corrida acotada: tipos, lint y formato bien; 548 tests pasan y 3 fallan. El test de integración de la regla de permisos está entre los que pasan. No se corrió la verificación completa.

## Qué falta, en orden

~~Todo lo de esta lista está hecho~~ salvo el celular real y la verificación completa (ver el estado de arriba).


1. ~~Cambiar el número de la migración.~~ Hecho (y otra vez el 19/12, a `20270218121000`, porque `main` tomó 120800 y 120900): pasó de `20270218120700`, que también usa la worktree `explorar-asignar-89a7e4`, a `20270218120800`. Volver a comparar con `main` antes de fusionar.
2. **Confirmar los 3 tests que fallaban.** Ya están actualizados; falta ver la corrida en verde. Eran:
   - `tests/live-follow-view.test.ts`, «says what is on now…»: `view.now` ahora trae también `mine: false`, `role: null` y `notes: []`.
   - `tests/meeting-moments.test.ts`, los dos de «En vivo: …» (cerca de las líneas 379 y 397): `areaIndications` llega `undefined` a `liveNotes`. La causa probable es que la reunión simulada no pasa por `liveSnapshot.parse`. Confirmar que `readLive` sí lo hace antes de tocar solo el test.
3. **Revisión de permisos con `rls-reviewer`.** Se lanzó y no llegó a empezar: el hook `fail-stop` bloqueó sus lecturas. No hay ningún resultado. No commitear la migración sin ella.
4. **Probar en la app** con Sonido, streaming y voz, antes y durante una actividad, en ambas vistas, a 360 px. Medir con `scripts/auditar-diseno.mjs` y `scripts/medir-aire.mjs`.
   - Otras sesiones usan la misma base local: guardar la definición actual de `get_live_snapshot`, aplicar la migración, probar y después deshacerla.
5. **Documentos:** `DECISIONS.md`, `DESIGN.md`, `STATUS.md` y, en `PENDIENTES.md`, los hallazgos del informe que no se arreglen ahora.
6. **Commit de la migración** y de lo que falte, convencional, sin atribución a IA. Como cambia permisos y trae migración, va en una tanda propia. Fusionar, publicar y migrar producción necesitan el OK del propietario.

## Para probar

- Scripts y opiniones de los testers en `~/.cache/cronounidos/recorrido-equipos/` (copiados del directorio temporal; las capturas no se copiaron).
  - `shift-live.mjs --block "<actividad>" --into <min>` pone esa actividad en curso; antes, `source ~/.cache/cronounidos/pasada-env.sh`.
  - `notas-vivo.mjs` comprueba si Sonido ve «Headset del predicador» antes y durante la Predicación. Antes del arreglo: solo en «Pantalla completa» y solo antes.
  - `seed.mjs --limpiar` borra la organización de prueba y sus cuentas. Preguntar antes.
- Credenciales de prueba: `~/.cache/cronounidos/recorrido-equipos-creds.json`. No imprimirlas.
- Organización local `recorrido-equipos`; reunión en vivo `fd306302-15fd-4e2e-af75-7efe1d5f0e59`; reunión del 20/12 `a080bb53-39d6-449f-955c-564b367d9774`.
- El servidor del puerto 3100 está apagado: hay que compilar con estos cambios y levantarlo (`APP_URL=http://127.0.0.1:3100/crono`).
- Esta reunión no tiene indicaciones cargadas desde «Equipo» (`block_indications` con equipo): agregar una para probar `areaIndications`.

## Cómo se venía trabajando

- El propietario ve solo el mensaje final de cada turno.
- Aprobó el vigía para la tanda del recorrido. Los pasos pesados van por `vigia-run.py`.
- Cuando el hook `fail-stop` frenó por dos corridas fallidas seguidas, se le propusieron los pasos de arriba. Respondió pidiendo este traspaso.
