// Censo de rutas por clase de rol para la pasada (plan PLAN-PASADA-ANDROID-2 §5, P0):
// recorre cada ruta con una cuenta de cada clase en emulación de celular (Galaxy S23, 360 px)
// o de escritorio (1280 px), según PASADA_DISPOSITIVO, y
// registra desborde horizontal, violaciones graves de axe y redirecciones, con captura.
// SOLO local: usa las cuentas del fixture `pasada-android.mjs` y aborta si la API de
// Supabase no es 127.0.0.1:54321 o si la app no está en 127.0.0.1/localhost.
//
// Requisitos: stack local con el fixture cargado y la app en marcha contra ese stack,
// p. ej. (en otra terminal) `npm run build && npm run start` con
// NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 y la clave publicable local.
//   PASADA_BASE=http://127.0.0.1:3000 node scripts/pasada-censo-rutas.mjs
// Opcional: PASADA_BASE con prefijo (http://127.0.0.1:3000/crono), PASADA_OUT=<carpeta>,
// PASADA_CREDS_FILE, PASADA_CLASES=admin,imus (subconjunto),
// PASADA_DISPOSITIVO=s23 (por defecto) | escritorio.
// Salida: <out>/censo.json, <out>/CENSO.md y capturas en <out>/capturas/.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const base = (process.env.PASADA_BASE ?? "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const credsFile =
  process.env.PASADA_CREDS_FILE ??
  join(homedir(), ".cache", "cronounidos", "pasada-android-creds.json");
const out =
  process.env.PASADA_OUT ??
  join(
    homedir(),
    ".cache",
    "cronounidos",
    `censo-${new Date().toISOString().slice(0, 10)}-${process.env.PASADA_DISPOSITIVO ?? "s23"}`,
  );
// Galaxy S23 (SM-S911B): 1080×2340 a densidad 480 → 360×780 CSS px, factor 3.
const DISPOSITIVOS = {
  s23: {
    ...devices["Galaxy S9+"],
    viewport: { width: 360, height: 780 },
    screen: { width: 360, height: 780 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  },
  escritorio: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: 800 },
  },
};
const dispositivo = process.env.PASADA_DISPOSITIVO ?? "s23";
if (!DISPOSITIVOS[dispositivo])
  throw new Error(
    `PASADA_DISPOSITIVO desconocido: ${dispositivo} (s23 | escritorio).`,
  );
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const status = JSON.parse(
  execFileSync("supabase", ["status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }),
);
if (!/^http:\/\/127\.0\.0\.1:54321\/?$/.test(status.API_URL))
  throw new Error(
    "La API no es la local (127.0.0.1:54321). No se recorre nada.",
  );
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+(\/crono)?$/.test(base))
  throw new Error("PASADA_BASE debe ser la app local (127.0.0.1 o localhost).");
if (!existsSync(credsFile))
  throw new Error(`Falta ${credsFile}: cargá el fixture primero.`);
const creds = JSON.parse(readFileSync(credsFile, "utf8"));

const psql = (q) =>
  execFileSync("psql", [DB, "-X", "-v", "ON_ERROR_STOP=1", "-Atc", q], {
    encoding: "utf8",
  }).trim();
const meeting =
  psql(
    "select m.id from public.meetings m join public.organizations o on o.id=m.org_id where o.slug='pasada-android' and m.title='Domingo completo' limit 1",
  ) ||
  psql(
    "select m.id from public.meetings m join public.organizations o on o.id=m.org_id where o.slug='pasada-android' order by m.date limit 1",
  );
const team = psql(
  "select t.id from public.teams t join public.organizations o on o.id=t.org_id where o.slug='pasada-android' and t.name ilike 'Música' limit 1",
);

// Una cuenta por clase de rol (claves del fixture).
const CLASES = {
  admin: "Admin",
  pastor: "Pastor",
  rprog: "Resp. Programa",
  iprog: "Int. Programa",
  rmus: "Resp. Música",
  imus: "Int. Música",
  rsonido: "Resp. Sonido",
  idos: "Int. Multimedia y Sonido",
  nueva: "Sin equipo (completar perfil)",
  pendiente: "Pendiente",
  suspendida: "Suspendida",
};
const elegidas = (
  process.env.PASADA_CLASES ?? Object.keys(CLASES).join(",")
).split(",");

const person = psql(
  "select p.id from public.people p join public.organizations o on o.id=p.org_id where o.slug='pasada-android' order by p.id limit 1",
);
const nota = psql("select id from public.team_notes order by id limit 1");

const RUTAS = [
  "/inicio",
  "/mas",
  "/cuenta",
  "/avisos",
  "/calendario",
  "/respuestas",
  "/confirmaciones",
  "/disponibilidad",
  "/disponibilidad/equipo",
  "/mi-area",
  "/mi-area/equipo",
  "/notas",
  "/pedidos",
  "/personas",
  "/repertorio",
  "/canciones",
  "/cobertura",
  "/cobertura/personas",
  "/cronograma",
  "/cronograma/nueva",
  "/cronograma/catalogos",
  "/cronograma/contenidos",
  "/ensayos",
  "/ensayos/nuevo",
  "/respuestas?tab=feedback",
  "/feedback/admin",
  "/personas?view=por-aprobar",
  "/personas?view=personas",
  "/administracion/reportes",
  "/administracion/historial",
  "/administracion/diagnostico",
  "/completar-perfil",
  "/pendiente",
  "/administracion/iglesia",
  "/mi-servicio",
  "/recursos",
  "/ingresar",
  "/registro",
  "/recuperar",
  "/unirse",
  "/confirmar-enlace",
  "/actualizar-clave",
  "/demo/cronograma",
  "/demo/editor",
  "/demo/sistema",
  ...(person ? [`/personas/${person}`] : []),
  ...(nota ? [`/notas/${nota}`] : []),
  ...(meeting
    ? [
        "",
        "/ver",
        "/resumen",
        "/personas",
        "/cierre",
        "/compartir",
        "/en-vivo",
        "/observacion",
      ].map((s) => `/cronograma/${meeting}${s}`)
    : []),
  ...(meeting
    ? [
        `/en-vivo/${meeting}`,
        `/reuniones/${meeting}`,
        `/repertorio/${meeting}`,
        `/material/${meeting}`,
      ]
    : []),
  ...(meeting && team ? [`/cronograma/${meeting}/equipos/${team}`] : []),
];

mkdirSync(join(out, "capturas"), { recursive: true });
const browser = await chromium.launch({
  executablePath: existsSync(chrome) ? chrome : undefined,
});
const filas = [];
const slug = (s) =>
  s
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
const vistas = new Set();

for (const key of elegidas) {
  if (!creds[key]) {
    console.warn(`(omitido) sin credenciales para ${key}`);
    continue;
  }
  const ctx = await browser.newContext({
    ...DISPOSITIVOS[dispositivo],
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  await page.goto(`${base}/ingresar`);
  await page
    .getByRole("textbox", { name: "Correo electrónico" })
    .fill(creds[key].email);
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(creds[key].password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await page
    .waitForURL((u) => !/\/ingresar\/?$/.test(u.pathname), { timeout: 20000 })
    .catch(() => {});
  for (const ruta of RUTAS) {
    const fila = {
      clase: CLASES[key],
      cuenta: key,
      ruta,
      url: null,
      http: null,
      desborde: 0,
      axe: [],
      error: null,
    };
    try {
      const res = await page.goto(`${base}${ruta}`, {
        waitUntil: "load",
        timeout: 30000,
      });
      await page
        .waitForLoadState("networkidle", { timeout: 8000 })
        .catch(() => {});
      fila.http = res?.status() ?? null;
      fila.url = new URL(page.url()).pathname;
      fila.desborde = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      const r = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      fila.axe = r.violations
        .filter((v) => ["serious", "critical"].includes(v.impact))
        .map((v) => `${v.id}(${v.nodes.length})`);
      const primera = !vistas.has(ruta);
      vistas.add(ruta);
      if (
        primera ||
        fila.desborde > 1 ||
        fila.axe.length ||
        (fila.http ?? 200) >= 400
      )
        await page.screenshot({
          path: join(out, "capturas", `${key}-${slug(ruta)}.jpg`),
          type: "jpeg",
          quality: 60,
          fullPage: true,
        });
    } catch (e) {
      fila.error = String(e.message ?? e).split("\n")[0];
    }
    filas.push(fila);
  }
  await ctx.close();
}
await browser.close();

writeFileSync(join(out, "censo.json"), JSON.stringify(filas, null, 2));
const malas = filas.filter(
  (f) => f.error || f.desborde > 1 || f.axe.length || (f.http ?? 200) >= 400,
);
const md = [
  `# Censo de rutas (${new Date().toISOString().slice(0, 10)})`,
  "",
  `Base: ${base} · ${dispositivo} · ${filas.length} visitas · ${malas.length} con desborde, axe grave/crítico, error o HTTP ≥ 400. Las redirecciones por permiso se ven en la columna «Terminó en».`,
  "",
  "| Clase | Ruta | Terminó en | HTTP | Desborde px | Axe grave/crítico | Error |",
  "|---|---|---|---|---|---|---|",
  ...malas.map(
    (f) =>
      `| ${f.clase} | ${f.ruta} | ${f.url ?? "—"} | ${f.http ?? "—"} | ${f.desborde} | ${f.axe.join(", ") || "—"} | ${f.error ?? "—"} |`,
  ),
  "",
].join("\n");
writeFileSync(join(out, "CENSO.md"), md);
console.log(
  `Censo en ${out}: ${filas.length} visitas, ${malas.length} con hallazgos.`,
);
