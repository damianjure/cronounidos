# V2 etapa 10 — Relevo del control del vivo
Objetivo: detectar que quien controla el vivo perdió la conexión y permitir que otra persona autorizada tome el control a mano, sin traspaso automático. Rama `claude/v2-e10-relevo-vivo-853e83` (worktree `v2-e10-relevo-vivo-853e83`, cortada de `chore/docs-v2`). Entrega: sin push ni PR (los decide el propietario). Runner: vitest (PGlite para SQL, jsdom para la consola).

## Specs
- S1 «Señal de vida: la consola de quien controla avisa al servidor cada pocos segundos.»
- S2 «Aviso visible: si pasan 30 segundos sin señal, todas las personas autorizadas con la consola abierta ven «Ana perdió la conexión hace 40 s» y el botón «Tomar el control».»
- S3 «Toma manual: la primera persona que lo toca queda con el control; las demás ven quién lo tomó. Sin traspaso automático ni cadena de suplentes.»
- S4 «Regreso: quien controlaba ve «María tiene el control». Puede volver a tomarlo si su acceso lo permite; si no, espera que se lo cedan.»
- S5 «Nadie disponible: la consola muestra «El vivo está sin controlador» hasta que alguien autorizado lo tome. Administración siempre puede cerrar la reunión.»
- S6 «Suplente opcional: antes de empezar se puede marcar a una persona como suplente; solo cambia que su aviso aparece destacado, no recibe el control por sí sola.»
- S7 (restricción) No se redefine quién puede tomar el control: se reutiliza `public.take_live_control` tal cual; no se tocan permisos, roles ni `permission_grants`. Migración nueva y aditiva.
- S8 Pruebas exigidas: dos personas que toman a la vez, regreso antes y después de los 30 s, pantalla desactualizada que intenta operar, consola sin red; y tomar el control como hoy sigue funcionando.

## Tasks
- T1 S1,S2,S3,S4,S5,S6,S7,S8 (SQL) inline — pruebas RED + migración aditiva
- T2 S1–S6 (servidor) inline — acciones de servidor (señal, toma con comparación, suplente)
- T3 S1–S6 (consola) inline — latido, aviso, «sin controlador», suplente
- T4 S8 inline — pruebas de componente (consola sin red, pantalla desactualizada)
- T5 docs inline — STATUS.md y DECISIONS.md

## Log
- L1 (2026-11-11) Pedido original: implementar la etapa 10 del plan V2 (`docs/V2-PLAN-ETAPA-1.md`), seis puntos, con los cuidados A–C del propietario (aislamiento en worktree, revisión RLS con subagente, no redefinir autorización de `take_live_control`).
- L2 Definición efectiva de `take_live_control` (todas las migraciones aplicadas en PGlite): exige `private.can(org,'operate_live') and private.user_is_live_delegate(org,auth.uid())`. Se reutiliza llamándola desde la nueva función de toma.
