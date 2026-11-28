# Estado para retomar — 28/11/2026 (noche)

Reemplaza a `ESTADO-AL-PAUSAR-2026-11-28.md`, que quedó como historia: lo que ahí figuraba como pendiente se hizo. Esto es lo que hay que saber para empezar una sesión nueva sin releer la conversación.

## Dónde está todo

- Repo: `/Users/damian/Documents/ChatGPT/Crono Unidos` — rama **`main`**, árbol limpio, al día con `origin/main`.
- **PR #265 fusionado** (commit de merge `7ffd04b`): entrega de Alabanza, revisión por roles y suite E2E actualizada.
- **Producción desplegada:** deploy `crono-unidos-4z0aeenmj`, estado Ready, alias `unidos.digital` y `www.unidos.digital`. **La app vive bajo `/crono`**: `https://unidos.digital/crono/ingresar` (200, «Ingresar · Crono US»). `/ingresar` sin el prefijo da 404 de Vercel.
- **21 + 12 migraciones** están aplicadas a producción (`ivmhgizuofxdvvvzdxnl`). La ventana entre la base y el código quedó cerrada con el deploy: el rol especial «Producción» ya no se ofrece.
- Commits de esta tanda: `05f9a88` test(e2e) (suite + documentos), `f93c19c` docs(pendientes), `5140b66` docs(estado al retomar), `e3af944` docs(«En vivo» descartado), `8da228f` docs(cierre del pendiente), `0e76b13` y `2faa4c2` docs(realtime), `049bc62` fix(live) canal sano en `SUBSCRIBED`, `d22b03a` fix(live) reintento acotado (**revertido** en `dd159c2`), `7807774` docs.

## Estado de la suite

- **Autenticada completa: 175 pasan / 21 omitidas (deliberadas) / 0 fallan**, 13,8 min. Línea base antes del trabajo: 124 / 53.
- `npm run check` exit 0 (build aislado). Lint 0 errores con 24 warnings preexistentes; Prettier y `tsc` limpios.
- El detalle de cada corrección está en `odd/tasks/e2e-suite-actualizada.md` (T1, T2 cerradas, log L2–L8).

## Lo que queda abierto

1. **Defecto: «En vivo» en el menú sin mirar `operate_live`** (`nav-context.ts:85-95` + `nav.ts:200`). Sev. 2. Anotado en `PENDIENTES.md` con el arreglo propuesto.
2. **Realtime: S1 arreglado, reintento revertido, causa encontrada en el entorno.** Sev. 3. La consola marca el canal sano al confirmarse `SUBSCRIBED` (`049bc62`; el evento `system` nunca llega). El reintento de `d22b03a` **se revirtió** en `dd159c2`: rompía el E2E del vivo 3 de 3 (sin él pasa). Recrear el canal de Broadcast al reconectar corta el aviso rápido entre dispositivos. El motivo del rechazo viaja en el segundo argumento de `subscribe`: `RealtimeDisabledForConfiguration: Unable to subscribe to changes with given parameters`. Es configuración del servicio local, no código de la app, y no aparece en el log del contenedor. **Próximo paso:** hacer funcionar Realtime en el entorno; recién después, rehacer el reintento sin tocar Broadcast, midiendo el E2E. T3 va después de eso. Detalle en `odd/tasks/vivo-realtime.md` (L16-L18).
3. **Recorrido con una cuenta real en producción** — nada de esto se vio en pantalla real después del deploy.
4. Grupo B y C de UX (H12, H33, H38, H29) y las respuestas de dueño redactadas en `docs/pruebas/RUTA-REVISION-POR-ROLES.md`.
5. **Ramas sin fusionar, con trabajo real** (no borrar sin mirar): `ci/reactivar-actions` (reactiva Actions), `docs/arreglar-ux` (+321), `docs/checklist-pruebas-ui-celular` (+92), `docs/estado-tras-fusion` (+6), `feat/disponibilidad-con-funcion` (13 archivos, +1000) — esta última vive en el worktree `~/Documents/ChatGPT/cronounidos-merge`.
6. **Clon viejo `~/Dev/cronounidosxxxx`**: tiene un merge del 6/11 detenido con 8 conflictos y 22 días de staging encima. Es otro clon, no este repo; decidir si se descarta.

## Limpieza hecha el 28/11 (noche)

- 10 ramas locales ya fusionadas eliminadas y 2 worktrees fusionados removidos (`.claude/worktrees/chore-knip-dead-code-7a2e6a`, `.claude/worktrees/fix-inicio-wireframe`). Las ramas remotas fusionadas ya no existían.
- ~9 GB de cachés de build derivadas (`.next*`) borradas; quedan 44 GB libres.

## Entorno local (trampas ya sufridas)

- `export DOCKER_HOST="unix://$HOME/.colima/default/docker.sock"`; Chrome del sistema en `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.
- El build de E2E flakea con `WasmHash` (`bundle5.js`): `rm -rf .next-auth-e2e` y reintentar.
- `npm run check` con `NEXT_BUILD_DIR` propio **modifica `tsconfig.json`** (agrega el dir a `include`): revertirlo antes de commitear.
- CI de GitHub no corre (solo Dependabot): la evidencia es local.
- Delegación a este repo: `subagent_run` con **`repository_root`** (no `workspace_root`).
