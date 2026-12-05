-- Alabanza · recordatorio de letras: aviso a Música 48 h antes de la reunión
-- cuando al repertorio todavía le faltan letras. Su propia migración porque un
-- valor de enum no se puede usar en la transacción que lo agrega (mismo patrón
-- que 20261216200000_notice_kind_alabanza). Solo suma un valor: no cambia avisos
-- existentes. Quién lo recibe y cuándo se decide en la función que lo envía
-- (20261222100100). PREPARACIÓN LOCAL: no se aplica al Supabase real sin el OK
-- puntual del propietario.
-- Reversa: no se puede quitar un valor de un enum en uso; se deja el valor y se
-- retira la función que lo envía.
alter type public.assignment_notice_kind add value if not exists 'lyrics_missing_reminder';
