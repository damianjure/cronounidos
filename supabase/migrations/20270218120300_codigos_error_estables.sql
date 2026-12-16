-- Códigos de error estables: cada rechazo que la app lee sale con un SQLSTATE
-- propio (42501 sin permiso, CU### el resto). El texto NO cambia.
-- Generada por scripts/generar-migracion-codigos.mjs desde src/lib/db-errors.ts.
--
-- Un errcode propio deja de ser `raise_exception` (P0001): las dos funciones que
-- todavía atrapaban esa condición pasan a atrapar el código nuevo.
do $$
declare
  f record;
  m record;
  d text;
  n text;
  head text;
begin
  -- 1. Cada raise de un texto registrado lleva su código.
  for f in
    select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
     where s.nspname in ('public', 'private') and p.prokind = 'f'
       and p.prosrc ~* 'raise\s+exception'
     order by p.oid::regprocedure::text
  loop
    d := pg_get_functiondef(f.oid);
    n := d;
    for m in
      select * from (values
        ('Forbidden', '42501'),
        ('Forbidden contacts', '42501'),
        ('Forbidden access', '42501'),
        ('Forbidden private data', '42501'),
        ('Not allowed', '42501'),
        ('Version conflict', 'CU001'),
        ('Meeting closed', 'CU002'),
        ('Closed meeting', 'CU002'),
        ('Retry input changed', 'CU003'),
        ('Request conflict', 'CU004'),
        ('Request already exists', 'CU005'),
        ('Conflict changed', 'CU006'),
        ('Resource changed', 'CU007'),
        ('Invalid name', 'CU008'),
        ('Invalid reason', 'CU009'),
        ('Past deadline', 'CU010'),
        ('Invalid deadline', 'CU011'),
        ('Not pending', 'CU012'),
        ('Person unavailable', 'CU101'),
        ('Staffing conflict', 'CU102'),
        ('Confirmation conflict', 'CU103'),
        ('Replacement changed', 'CU104'),
        ('Already assigned', 'CU105'),
        ('Person already assigned', 'CU106'),
        ('Invalid dates', 'CU107'),
        ('Invalid range', 'CU108'),
        ('Invalid note', 'CU109'),
        ('Invalid notes', 'CU109'),
        ('Not asked', 'CU110'),
        ('Not asked: not found', 'CU110'),
        ('Not requested', 'CU111'),
        ('Already taken', 'CU112'),
        ('Invalid swap', 'CU113'),
        ('A swap is already pending', 'CU114'),
        ('Swap not pending', 'CU115'),
        ('Another operator has control', 'CU201'),
        ('Not the controller', 'CU202'),
        ('Not live', 'CU203'),
        ('Meeting not live', 'CU203'),
        ('Meeting not running', 'CU204'),
        ('Meeting not interrupted', 'CU205'),
        ('No pending interruption', 'CU206'),
        ('No pending activities', 'CU207'),
        ('Interruption already requested', 'CU208'),
        ('Controller answer required', 'CU209'),
        ('Activity choice required', 'CU210'),
        ('Invalid activity choice', 'CU211'),
        ('Invalid activity', 'CU212'),
        ('Current activity removed: confirmation required', 'CU213'),
        ('Confirmation required', 'CU214'),
        ('Confirmation required to take control', 'CU215'),
        ('Confirmation required to start or close the meeting', 'CU216'),
        ('Only the Responsable or Admin can start or close the meeting', 'CU217'),
        ('Invalid remaining time', 'CU218'),
        ('Invalid substitute', 'CU219'),
        ('Invalid recipient', 'CU220'),
        ('Live already started', 'CU221'),
        ('Live version conflict', 'CU222'),
        ('Pending changes changed', 'CU223'),
        ('Published meeting required', 'CU224'),
        ('Publish permission required', 'CU301'),
        ('Review out of date', 'CU302'),
        ('Draft revision required', 'CU303'),
        ('No pending review', 'CU304'),
        ('Existing draft must be resolved first', 'CU305'),
        ('Live revision frozen', 'CU306'),
        ('Template version conflict', 'CU307'),
        ('Assignment not unique in current draft', 'CU308'),
        ('Functions changed', 'CU309'),
        ('Series archived', 'CU310'),
        ('Series changed', 'CU311'),
        ('Series has private meetings', 'CU312'),
        ('Series name taken', 'CU313'),
        ('Invalid meeting', 'CU314'),
        ('Invalid meeting type', 'CU315'),
        ('Invalid meeting metadata', 'CU316'),
        ('Invalid mention', 'CU317'),
        ('Invalid mentions', 'CU317'),
        ('Participant version conflict', 'CU318'),
        ('Repertoire version conflict', 'CU401'),
        ('Material version conflict', 'CU402'),
        ('Repertoire changed since', 'CU403'),
        ('Chords changed since', 'CU404'),
        ('Lyrics changed since', 'CU405'),
        ('Already answered', 'CU406'),
        ('Live started', 'CU407'),
        ('Invalid chords', 'CU408'),
        ('Invalid key', 'CU409'),
        ('Invalid lead voices', 'CU410'),
        ('Invalid leader', 'CU411'),
        ('Invalid link', 'CU412'),
        ('Invalid playlist', 'CU413'),
        ('Invalid worship team', 'CU414'),
        ('Empty repertoire', 'CU415'),
        ('No material', 'CU416'),
        ('Nothing to undo', 'CU417'),
        ('Duplicate song', 'CU418'),
        ('Duplicate', 'CU501'),
        ('Duplicate area', 'CU502'),
        ('Duplicate custom field', 'CU503'),
        ('Duplicate responsible', 'CU504'),
        ('Access already defined', 'CU505'),
        ('Legacy request: choose the new access', 'CU506'),
        ('Empty formation', 'CU507'),
        ('Formation exists', 'CU508'),
        ('Invalid formation', 'CU509'),
        ('Already invited', 'CU510'),
        ('Invitation is not pending', 'CU511'),
        ('Invitation in progress', 'CU512'),
        ('Meeting is live', 'CU513'),
        ('Only accepted', 'CU514'),
        ('Only pending', 'CU515'),
        ('Rehearsal cannot be duplicated', 'CU516'),
        ('Invalid team', 'CU517'),
        ('Invalid team or role', 'CU518'),
        ('Invalid team person', 'CU519'),
        ('Invalid team role', 'CU520'),
        ('Invalid teams', 'CU521'),
        ('Invalid responsible role', 'CU522'),
        ('Responsible', 'CU523'),
        ('Too many responsibles', 'CU524'),
        ('Too many pending requests', 'CU525'),
        ('Team has no Responsable', 'CU526'),
        ('Roles changed', 'CU527')
      ) as t(message, code)
    loop
      head := '(?:raise|RAISE)\s+(?:exception|EXCEPTION)\s+'''
        || regexp_replace(m.message, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') || '''';
      -- Ya tenía errcode: se cambia el valor.
      n := regexp_replace(n, '(' || head || '\s+(?:using|USING)\s[^;]*errcode\s*=\s*'')[^'']*''',
        '\1' || m.code || '''', 'g');
      -- Sin USING.
      n := regexp_replace(n, '(' || head || ')\s*;',
        '\1 using errcode = ''' || m.code || ''';', 'g');
      -- Con USING (hint, detail) pero sin errcode.
      n := regexp_replace(n, '(' || head || '\s+(?:using|USING)\s+)(?![^;]*errcode)',
        '\1errcode = ''' || m.code || ''', ', 'g');
    end loop;
    if n <> d then execute n; end if;
  end loop;

  -- 2. Las capturas de `raise_exception` que dependían de esos rechazos.
  for f in
    select p.oid, p.proname,
           case p.proname
             when 'repertoire_song_counts' then 'when insufficient_privilege then'
             else 'when sqlstate ''CU517'' then'
           end as capture
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('repertoire_song_counts', 'save_usual_meeting')
  loop
    d := pg_get_functiondef(f.oid);
    if position(f.capture in d) = 0 then
      n := regexp_replace(d, 'when\s+raise_exception\s+then', f.capture, 'g');
      if n = d then raise exception '% patch did not apply', f.proname; end if;
      execute n;
    end if;
  end loop;
end $$;
