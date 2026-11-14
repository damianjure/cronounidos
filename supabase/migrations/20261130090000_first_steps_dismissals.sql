-- «Primeros pasos» (Inicio, cuentas que no son administradoras): marca por
-- cuenta de que la persona descartó la tarjeta. Cada cuenta lee, crea y borra
-- solo la suya (borrarla trae la tarjeta de vuelta); nadie más la ve y anon no
-- accede. Aditiva: no toca tablas existentes.
create table public.first_steps_dismissals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dismissed_at timestamptz not null default now()
);
alter table public.first_steps_dismissals enable row level security;
revoke all on public.first_steps_dismissals from public, anon, authenticated;
grant select, insert, delete on public.first_steps_dismissals to authenticated;
create policy first_steps_dismissals_own_select on public.first_steps_dismissals
  for select to authenticated using (user_id = (select auth.uid()));
create policy first_steps_dismissals_own_insert on public.first_steps_dismissals
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy first_steps_dismissals_own_delete on public.first_steps_dismissals
  for delete to authenticated using (user_id = (select auth.uid()));
