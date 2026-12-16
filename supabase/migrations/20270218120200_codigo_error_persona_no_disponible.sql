-- Códigos de error estables, etapa 1: «Person unavailable» → SQLSTATE CU101.
--
-- La app decidía por el TEXTO del error (`message.includes("Person unavailable")`).
-- Desde acá el error lleva además un código estable que la app lee en
-- `error.code`. El texto NO cambia: los clientes anteriores a este cambio, los
-- tests de integración y cualquier otro lector del mensaje siguen andando.
--
-- Un errcode propio deja de ser `raise_exception` (P0001), así que los dos
-- lugares de SQL que atrapaban `when raise_exception` y comparaban `sqlerrm`
-- se pasan a `when sqlstate 'CU101'`. Si no se migraran, la carga automática de
-- puestos y la copia de la dotación fallarían en vez de dejar el puesto libre.
--
-- Se parchea sobre la definición vigente (`pg_get_functiondef`), como ya hacen
-- 20261117110000 y 20270123100000; cada reemplazo verifica que se aplicó.
do $$
declare
  d text;
  n text;
begin
  -- 1. Trigger sobre assignments (alta o cambio de persona).
  d := pg_get_functiondef('private.guard_unavailable_assignment()'::regprocedure);
  n := replace(d,
    'raise exception ''Person unavailable'' using hint = new.person_id::text;',
    'raise exception ''Person unavailable'' using errcode = ''CU101'', hint = new.person_id::text;');
  if n = d then raise exception 'guard_unavailable_assignment patch did not apply'; end if;
  execute n;

  -- 2. Participantes y partes con nombre (triggers de block_participants y block_parts).
  d := pg_get_functiondef('private.require_participant_available(uuid,uuid,uuid,date)'::regprocedure);
  n := replace(d,
    'raise exception ''Person unavailable'';',
    'raise exception ''Person unavailable'' using errcode = ''CU101'';');
  if n = d then raise exception 'require_participant_available patch did not apply'; end if;
  execute n;

  -- 3. Carga automática: la persona ausente se salta, cualquier otro error sube.
  -- Se busca por nombre (no por firma): la firma ya cambió desde que se creó.
  n := null;
  for d in
    select pg_get_functiondef(p.oid) from pg_proc p
    where p.pronamespace = 'private'::regnamespace and p.proname = 'load_position'
  loop
    n := regexp_replace(d,
      'when raise_exception then\s*if sqlerrm <> ''Person unavailable'' then raise; end if;',
      'when sqlstate ''CU101'' then null; -- absent that day: try the next person');
    if n = d then raise exception 'load_position patch did not apply'; end if;
    execute n;
  end loop;
  if n is null then raise exception 'load_position not found'; end if;

  -- 4. Copia de la dotación: la persona ausente el día nuevo deja el puesto libre.
  n := null;
  for d in
    select pg_get_functiondef(p.oid) from pg_proc p
    where p.pronamespace = 'private'::regnamespace and p.proname = 'copy_meeting_staffing'
  loop
    n := regexp_replace(d,
      'when raise_exception then\s*-- absent on the new day: the position stays free\s*if sqlerrm <> ''Person unavailable'' then raise; end if;',
      'when sqlstate ''CU101'' then null; -- absent on the new day: the position stays free');
    if n = d then raise exception 'copy_meeting_staffing patch did not apply'; end if;
    execute n;
  end loop;
  if n is null then raise exception 'copy_meeting_staffing not found'; end if;
end $$;
