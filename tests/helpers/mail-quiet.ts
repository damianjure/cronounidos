import type { PGlite } from "@electric-sql/pglite";

// Quiet hours (22:00-08:00 Buenos Aires) hold first attempts of mail, so a test
// that claims mail would fail between those hours. Test databases replace the
// clock wrapper with «never quiet»; tests of the rule itself switch it back.
// Guarded: a database built from a subset of migrations may not have it yet.
export const mailQuietSql = (quiet: boolean) => `do $do$ begin
 if to_regprocedure('private.mail_quiet_now()') is not null then
  execute 'create or replace function private.mail_quiet_now() returns boolean language sql as ''select ${quiet}''';
 end if;
end $do$;`;

export const setMailQuiet = (db: PGlite, quiet = false) =>
  db.exec(mailQuietSql(quiet));
