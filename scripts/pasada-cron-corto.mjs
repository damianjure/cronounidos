// Horarios cortos de pg_cron SOLO para la pasada en el celular (base LOCAL).
// Sin migración: cambia el horario en `cron.job` de la base local y se restaura después.
//
//   node scripts/pasada-cron-corto.mjs aplicar     # respalda y pone */2 * * * *
//   node scripts/pasada-cron-corto.mjs estado      # muestra los trabajos y las últimas corridas
//   node scripts/pasada-cron-corto.mjs restaurar   # vuelve a los horarios del respaldo y verifica
//
// Se niega a correr si la API no es http://127.0.0.1:54321 o si la base no es 127.0.0.1:54322.
// Respaldo: ~/.cache/cronounidos/cron-job-backup.json (o PASADA_CRON_BACKUP=<ruta>).
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SHORT = "*/2 * * * *";
const JOBS = [
  "crono-unidos-assignment-reminders",
  "crono-unidos-task-reminders",
  "crono-unidos-notice-expiry",
];
const backupFile =
  process.env.PASADA_CRON_BACKUP ??
  join(homedir(), ".cache", "cronounidos", "cron-job-backup.json");

export function isLocalApi(url) {
  return /^http:\/\/127\.0\.0\.1:54321\/?$/.test(url ?? "");
}
export function isLocalDb(url) {
  return /@127\.0\.0\.1:54322\//.test(url ?? "");
}

const sql = (text) =>
  execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-Atc", text], {
    encoding: "utf8",
  }).trim();

function assertLocal() {
  let status;
  try {
    status = JSON.parse(
      execFileSync("supabase", ["status", "-o", "json"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    );
  } catch {
    throw new Error(
      "No pude leer `supabase status`: ¿está el stack local en marcha?",
    );
  }
  if (!isLocalApi(status.API_URL) || !isLocalDb(DB))
    throw new Error(
      "La API no es la local (127.0.0.1:54321). No se cambia ningún horario.",
    );
}

const listJobs = () =>
  JSON.parse(
    sql(
      `select coalesce(json_agg(json_build_object('jobid',jobid,'jobname',jobname,'schedule',schedule,'active',active) order by jobid),'[]') from cron.job`,
    ),
  );

const show = () => {
  console.log(
    sql(`select jobid, jobname, schedule, active from cron.job order by jobid`),
  );
  console.log("--- últimas corridas ---");
  console.log(
    sql(
      `select d.jobid, j.jobname, d.status, d.start_time from cron.job_run_details d join cron.job j using (jobid) where j.jobname = any(array['${JOBS.join("','")}']) order by d.start_time desc limit 9`,
    ) || "(sin corridas todavía)",
  );
};

const cmd = process.argv[2];
if (!["aplicar", "restaurar", "estado"].includes(cmd)) {
  console.error(
    "Uso: node scripts/pasada-cron-corto.mjs aplicar|estado|restaurar",
  );
  process.exit(2);
}
assertLocal();

if (cmd === "estado") show();

if (cmd === "aplicar") {
  if (existsSync(backupFile))
    throw new Error(
      `Ya hay un respaldo (${backupFile}): restauralo primero con «restaurar» para no perder los horarios originales.`,
    );
  const jobs = listJobs();
  const missing = JOBS.filter((n) => !jobs.some((j) => j.jobname === n));
  if (missing.length)
    throw new Error(`Faltan trabajos en cron.job: ${missing.join(", ")}`);
  mkdirSync(dirname(backupFile), { recursive: true });
  writeFileSync(backupFile, JSON.stringify(jobs, null, 2));
  chmodSync(backupFile, 0o600);
  for (const name of JOBS) {
    const { jobid } = jobs.find((j) => j.jobname === name);
    sql(`select cron.alter_job(${Number(jobid)}, schedule => '${SHORT}')`);
  }
  show();
  console.log(
    `Respaldo en ${backupFile}. Restaurá con «restaurar» al terminar.`,
  );
}

if (cmd === "restaurar") {
  if (!existsSync(backupFile))
    throw new Error(`No hay respaldo en ${backupFile}: no se cambia nada.`);
  const saved = JSON.parse(readFileSync(backupFile, "utf8"));
  for (const j of saved)
    sql(
      `select cron.alter_job(${Number(j.jobid)}, schedule => '${String(j.schedule).replaceAll("'", "''")}')`,
    );
  const now = listJobs();
  const bad = saved.filter(
    (j) => now.find((n) => n.jobid === j.jobid)?.schedule !== j.schedule,
  );
  show();
  if (bad.length)
    throw new Error(
      `No coincide el horario de: ${bad.map((j) => j.jobname).join(", ")}`,
    );
  console.log("Horarios restaurados y verificados contra el respaldo.");
  writeFileSync(backupFile + ".restaurado", JSON.stringify(saved, null, 2));
  execFileSync("rm", [backupFile]);
}
