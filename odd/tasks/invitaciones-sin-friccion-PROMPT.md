# Prompt de traspaso — Invitaciones sin fricción (T4–T6)

Seguí el trabajo «Invitaciones sin fricción» en el repo `/Users/damian/Documents/ChatGPT/Crono Unidos`, rama `feat/invitaciones-sin-friccion` (no cambiar de rama ni pushear sin que lo pida). Leé antes `AGENTS.md`, `docs/STATUS.md` y `odd/tasks/invitaciones-sin-friccion.md` (specs S1–S8, tareas, log; es la fuente de verdad). Respondé en español.

## Estado
- Hecho y commiteado: T1 `5a743e6`+`ac2696e` (tabla `team_join_requests`, funciones `submit_my_team_requests` y `resolve_team_request`, RLS), T2 `ed06264`+`00add40` (`claim_my_invitation` vincula al reclamar invitaciones de admin/editor; `my_person_suggestion` y `accept_my_person_suggestion`), T3 `b4a59fc` (`my_team_invitation` + sección «Tus equipos» en `/completar-perfil`).
- Decisión del propietario (L3): «Sí, vincular». Vínculo ≠ permiso; el acceso de admin/editor sigue esperando a un admin.
- Suite completa 2284/2284, eslint y tsc limpios. Nada verificado en navegador. Migraciones solo probadas en PGlite; NO aplicar migraciones remotas.

## Pendiente
- **T4 (S3):** bandeja en la app para resolver pedidos de equipo. El admin ve todos; el responsable solo los de sus equipos (la base ya lo impone con `resolve_team_request` y RLS de `team_join_requests`). Ubicarla en Administración / el área del responsable; acciones aprobar y rechazar; mostrar persona y equipo. Tests unitarios de la acción y del componente.
- **T5 (S5):** en `src/app/(interno)/disponibilidad/page.tsx` («Vincular tu cuenta», hoy solo admin con selector y para no admins solo un enlace de WhatsApp): leer `my_person_suggestion()` y ofrecer un clic que llame `accept_my_person_suggestion()` (sin parámetros; el servidor decide la persona). Mantener el selector de admin como alternativa.
- **T6:** actualizar `docs/STATUS.md` (mover/ajustar «Invitaciones sin fricción»; hay cambios sin commitear del propietario en `docs/STATUS.md` y `docs/README.md`: no pisarlos ni commitearlos sin preguntar), `docs/DECISIONS.md` si corresponde, y correr `npm run verify` o equivalente (lint, tipos, formato, tests, build).

## Reglas del proyecto
- Flujo ODD: tests RED primero (observarlos fallar), luego implementar; commits pequeños con Conventional Commits, SIN línea Co-Authored-By ni atribución a IA.
- Cambios de seguridad/RLS/migraciones: pasar por un verificador independiente (adversarial) antes de cerrar; fixture de tests de integración: copiar el scaffolding PGlite de `tests/integration/person-link.test.ts`.
- Colores solo desde `src/app/tokens.css`; copy de UI en español rioplatense neutro como el resto de la app; sin datos reales en semillas.
- Si `npm run build` falla con EPERM al borrar `.next`, usar `NEXT_BUILD_DIR` distinto; no cambiar permisos.
- Supabase local: `supabase start -x vector` (el contenedor `vector` falla en esta máquina); Colima puede caerse en descargas largas.
- Reportar con honestidad qué quedó verificado y qué no (navegador, simulador, E2E).
