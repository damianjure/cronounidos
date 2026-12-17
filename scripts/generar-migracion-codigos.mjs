// Escribe la migración de códigos de error desde `DB_ERRORS`.
//
//   npm run migracion:nueva -- codigos_error_estables
//   node scripts/generar-migracion-codigos.mjs supabase/migrations/<archivo>.sql
//   node scripts/generar-migracion-codigos.mjs supabase/migrations/<archivo>.sql claveA claveB
//
// Sin claves escribe todas las de `DB_ERRORS` y las capturas de la etapa 2. Con
// claves, solo esas (migración aditiva para entradas nuevas de la tabla).
//
// La migración parchea las definiciones VIGENTES (`pg_get_functiondef`): no
// copia cuerpos, así no pisa cambios anteriores, y aplicarla dos veces no hace
// nada. No sobrescribe una migración ya versionada.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { DB_ERRORS } from "../src/lib/db-errors.ts";

const target = process.argv[2];
if (!target?.startsWith("supabase/migrations/"))
  throw new Error("Falta la ruta de la migración (supabase/migrations/…)");
if (execFileSync("git", ["ls-files", "--", target]).length)
  throw new Error(`${target} ya está versionada: creá una migración nueva`);

const only = process.argv.slice(3);
for (const key of only)
  if (!(key in DB_ERRORS)) throw new Error(`«${key}» no está en DB_ERRORS`);
const entries = only.length
  ? only.map((key) => DB_ERRORS[key])
  : Object.values(DB_ERRORS);
const quote = (s) => `'${s.replaceAll("'", "''")}'`;
const rows = entries
  .flatMap(({ code, messages }) =>
    messages.map((m) => `        (${quote(m)}, ${quote(code)})`),
  )
  .join(",\n");

const captures = only.length
  ? ""
  : `  -- 2. Las capturas de \`raise_exception\` que dependían de esos rechazos.
  for f in
    select p.oid, p.proname,
           case p.proname
             when 'repertoire_song_counts' then 'when insufficient_privilege then'
             else 'when sqlstate ''${DB_ERRORS.invalidTeam.code}'' then'
           end as capture
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('repertoire_song_counts', 'save_usual_meeting')
  loop
    d := pg_get_functiondef(f.oid);
    if position(f.capture in d) = 0 then
      n := regexp_replace(d, 'when\\s+raise_exception\\s+then', f.capture, 'g');
      if n = d then raise exception '% patch did not apply', f.proname; end if;
      execute n;
    end if;
  end loop;
`;

const sql = `-- Códigos de error estables: cada rechazo que la app lee sale con un SQLSTATE
-- propio (42501 sin permiso, CU### el resto). El texto NO cambia.
-- Generada por scripts/generar-migracion-codigos.mjs desde src/lib/db-errors.ts.
--
-- Un errcode propio deja de ser \`raise_exception\` (P0001): las dos funciones que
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
       and p.prosrc ~* 'raise\\s+exception'
     order by p.oid::regprocedure::text
  loop
    d := pg_get_functiondef(f.oid);
    n := d;
    for m in
      select * from (values
${rows}
      ) as t(message, code)
    loop
      head := '(?:raise|RAISE)\\s+(?:exception|EXCEPTION)\\s+'''
        || regexp_replace(m.message, '([.^$*+?()\\[\\]{}|\\\\])', '\\\\\\1', 'g') || '''';
      -- Ya tenía errcode: se cambia el valor.
      n := regexp_replace(n, '(' || head || '\\s+(?:using|USING)\\s[^;]*errcode\\s*=\\s*'')[^'']*''',
        '\\1' || m.code || '''', 'g');
      -- Sin USING.
      n := regexp_replace(n, '(' || head || ')\\s*;',
        '\\1 using errcode = ''' || m.code || ''';', 'g');
      -- Con USING (hint, detail) pero sin errcode.
      n := regexp_replace(n, '(' || head || '\\s+(?:using|USING)\\s+)(?![^;]*errcode)',
        '\\1errcode = ''' || m.code || ''', ', 'g');
    end loop;
    if n <> d then execute n; end if;
  end loop;

${captures}end $$;
`;

writeFileSync(target, sql);
console.log(`${target}: ${rows.split("\n").length} textos`);
