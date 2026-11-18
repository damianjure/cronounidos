-- Aviso a Producción por «Aún no lo sé» (decisión del propietario, 17/11/2026).
-- Un valor nuevo de enum no puede usarse en la transacción que lo crea; esta
-- migración solo lo agrega y la siguiente (20261208090100) lo usa.
alter type public.assignment_notice_kind add value if not exists 'planner_unsure_pending';
