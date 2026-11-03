# Pendientes para seguir — 27/10/2026

Foto del estado tras implementar el [plan de próximos pasos](../producto/PLAN-PROXIMOS-PASOS-2026-10-26.md) en el [PR #7](https://github.com/damianjure/cronounidos/pull/7) (rama `claude/plan-proximos-pasos-bb4b5e`, en borrador). El detalle de lo hecho está en [STATUS.md](../STATUS.md); las decisiones, en [DECISIONS.md](../DECISIONS.md).

## Hecho
Pasos 0, 1 y 2 completos; del paso 4, el resumen de cambios de los avisos; del paso 5, compartir por WhatsApp, tomar/ceder control del vivo y motivo obligatorio al rechazar. Decisiones 1 y 3 resueltas.

## 1. Cerrar el PR #7 (primero)
- [x] CI en verde: `foundation` pasa; la E2E autenticada pasa desde `496207b` (había tres pruebas desactualizadas, ver STATUS) y la de subruta se corrigió en `aa0558b`. Falta ver la corrida final en verde.
- [x] Verificador independiente para el control del vivo y el motivo de rechazo: 0 bloqueantes, 5 avisos (ver STATUS).
- [x] E2E del navegador para los controles nuevos: `live-control.spec.ts` (control y WhatsApp) y motivo en `flows`/`availability`.
- [x] Sacar el PR de borrador y fusionar (`1834d8d`, 27/10/2026).

## 2. Migraciones y release a Production
El Supabase compartido (`ivmhgizuofxdvvvzdxnl`) también lo usa Production.
- Aplicadas el 27/10/2026: `live_broadcast`, `live_start_keeps_editor_version`, `notice_change_summary`.
- **Aplicadas el 27/10/2026 después del deploy:** `20261028090200_live_control`, `20261028090300_decline_reason`, `20261028090500_live_control_name` y `20261028090600_confirmations_decline_reason` (detalle y huellas en STATUS). Rompen la interfaz de Production hasta que se publique este PR (sin motivo, «No disponible» falla; un segundo operador no puede avanzar). Aplicarlas **junto con el deploy**, no antes.
- [x] Reconciliar `supabase_migrations` (27/10/2026): versiones alineadas con los archivos `090000` a `090700`; se aplicó además `090700_agenda_relevance`, que faltaba. No se corrió `supabase db push`.
- [x] Anotar en STATUS qué se aplicó y cómo se verificó (huellas de funciones).

## 3. Piloto físico (paso 3)
Guion y criterios de éxito en la sección 7 del plan. Antes: aplicar las migraciones y tener Production con la versión nueva (o una preview contra una base que las tenga).
- [ ] Medir la latencia con y sin Broadcast (p95 ≤ 1 s) y fijar el objetivo (decisión 4).
- Decidido: el Broadcast sigue como aviso hasta ver las mediciones; se reevalúa con los resultados del piloto (esta semana).
- [ ] «Lo mío» en modo avión, en un Android de gama baja y en un iPhone con la PWA instalada.
- [ ] Probar el control del vivo con dos operadores reales.
- Los resultados se registran en STATUS.

## 4. Lo que falta de los pasos 4 y 5
- [x] Vista «Mío / Mi equipo» (V2-3) en la consulta del cronograma (sin migraciones). Queda «Necesita a mi equipo», que depende de V2-2. El resumen de cambios solo cubre asignaciones ancladas a una actividad, no puestos.
- [x] Mostrar quién controla el vivo (migración `090500`, sin aplicar).
- [x] Mostrar el motivo de rechazo en Confirmaciones junto a la respuesta (migración `090600`, sin aplicar). Hecho el 27/10/2026 ([PR #12](https://github.com/damianjure/cronounidos/pull/12)): el motivo se conserva en el historial al volver a confirmar. Migración aplicada en Production.
- [x] Revisar la duración de la sesión para no pedir contraseña un domingo. Ver [STATUS-HISTORIAL](../STATUS-HISTORIAL.md#sesión-y-contraseña-un-domingo--27102026): la sesión remota no expira por inactividad; se corrigió que un fallo de red hacia Auth se tratara como sesión cerrada.

## 5. Avisos de la copia sin conexión (no bloqueantes)
- El lector de `offline.html` no compara el usuario de la copia (se mitiga con el borrado previo al sincronizar).
- Un usuario no aprobado no dispara el borrado por 401.
- `/api/offline/snapshot` sin límite de tasa.
- `LOGOUT` borra la caché del shell y no la recrea hasta reinstalar el service worker.

## 6. Higiene
- [x] `feedback.spec.ts` pasa en la CI (la suite autenticada de `496207b`).
- [x] Umbral de ramas subido a 80 % (medido 80,69 %).
- [x] Dependabot activado: npm, semanal, máximo 3 PRs.
- [x] `agentRules: false` en `next.config.ts`: `next dev` ya no reescribe `AGENTS.md`.
- [x] Los 5 commits de docs de `codex/presentacion-proxima-fase` ya están en `main` con el PR #7.

## 7. Después del piloto
Paso 6 (Música mínima) y paso 7 (V2-2 dependencias de equipos). Decisiones cerradas el 27/10/2026: correo apagado (sin resumen diario por ahora) y Escenario por notas de bloque.

## Sigue congelado
Iteraciones C##, conductor por tramos, `scoped_grants`/`area_grants`, publicación separada en cinco áreas, correo por publicación, Escenario como módulo, revisores y colaboradores con vencimiento (C51–C62), cues V2-5, solicitudes del pastor, autoprogramación, servidor local tipo Stagetimer y enlace de invitado sin cuenta.
