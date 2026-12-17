-- Códigos de error estables: cada rechazo que la app lee sale con un SQLSTATE
-- propio (42501 sin permiso, CU### el resto). El texto NO cambia.
-- Generada con: node scripts/generar-migracion-codigos.mjs <esta> swapStale resourceInUse
--
-- Migración aditiva: «Swap is stale» (CU116) y «Resource in use» /
-- «Resource file in use» / «Resource file still in use» (CU319) salían sin
-- código y la app los leía por texto. Solo agrega el errcode a esos raise;
-- aplicarla dos veces no cambia nada.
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
        ('Swap is stale', 'CU116'),
        ('Resource in use', 'CU319'),
        ('Resource file in use', 'CU319'),
        ('Resource file still in use', 'CU319')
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

end $$;
