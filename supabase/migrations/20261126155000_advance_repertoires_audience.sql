-- E20 T8: la tabla de repertorios por adelantado cuelga de una reunión; lleva
-- la política de audiencia de ensayos como las demás (sin acceso directo, solo RPC).
create policy rehearsal_audience on public.advance_repertoires as restrictive for select to authenticated
  using (meeting_id is null or private.rehearsal_ok(meeting_id));
