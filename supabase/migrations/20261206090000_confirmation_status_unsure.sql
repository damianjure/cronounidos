-- «Aún no lo sé» (owner request 16/11/2026, wireframe «Respuestas» 1b): a fourth
-- answer for an assignment. Until now `pending` meant both «nobody answered» and
-- «didn't see it»; `unsure` is «I saw it and I can't tell yet».
-- A new enum value cannot be used in the transaction that creates it, so this
-- migration only adds the value; the next one (20261206100000) uses it.
alter type public.confirmation_status add value if not exists 'unsure';
