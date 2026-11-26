-- Reordenar 6.1 🔒 · «Equipo listo»: el aviso que recibe el Coordinador cuando
-- el Responsable marca su equipo. Su propia migración porque un valor de enum
-- no se puede usar en la transacción que lo agrega (mismo patrón que
-- 20261212085000_offer_dedupe_notice_kind). PREPARACIÓN LOCAL: no se aplica al
-- Supabase real sin el OK puntual del propietario.
-- Reversa: no se puede quitar un valor de un enum en uso; se deja el valor y se
-- retiran las funciones de 20261216170000_team_ready.
alter type public.assignment_notice_kind add value if not exists 'team_ready';
