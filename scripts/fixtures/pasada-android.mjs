// Organización ficticia «Iglesia Demo Pasada» para la pasada completa en Android
// (docs/PLAN-PASADA-ANDROID.md §2). SOLO Supabase LOCAL: aborta si la API no es
// 127.0.0.1:54321. Datos inventados; correos con el dominio reservado .invalid.
//
// Uso (stack local iniciado y base recién reseteada con `supabase db reset --local`):
//   node scripts/fixtures/pasada-android.mjs
// Opcional: PASADA_CREDS_FILE=<ruta> (por defecto, ~/.cache/cronounidos/pasada-android-creds.json).
//
// Los datos base (personas, roles, canciones, tipos) se cargan con la clave de servicio;
// todo lo que en la app es una acción de alguien (aprobar accesos, armar y publicar
// programas, cubrir puestos, confirmar, notas, tareas, pedidos) se hace iniciando
// sesión como esa persona y llamando a la misma función que usa la app.
// Las contraseñas se generan al azar, se guardan con permisos 600 fuera del repositorio
// y no se imprimen.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");

const SLUG = "pasada-android";
const DOMAIN = "pasada.invalid";
const TZ = "America/Argentina/Buenos_Aires";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

const status = JSON.parse(
  execFileSync("supabase", ["status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }),
);
if (!/^http:\/\/127\.0\.0\.1:54321\/?$/.test(status.API_URL))
  throw new Error("La API no es la local (127.0.0.1:54321). No se crea nada.");
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(status.API_URL, status.SERVICE_ROLE_KEY, opts);
const anonKey = status.PUBLISHABLE_KEY ?? status.ANON_KEY;

const sql = (text) =>
  execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-Atc", text], {
    encoding: "utf8",
  }).trim();
const must = (label, res) => {
  if (res.error) throw new Error(`${label}: ${res.error.message}`);
  return res.data;
};
const hex = (s, n) => createHash("sha256").update(s).digest("hex").slice(0, n);
const b62 = (s, n) => {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const h = createHash("sha256").update(s).digest();
  return Array.from({ length: n }, (_, i) => abc[h[i % h.length] % 62]).join(
    "",
  );
};

// Fechas relativas a hoy (zona de la organización).
const today = new Date(new Date().toLocaleString("en-US", { timeZone: TZ }));
const day = (offset) => {
  const d = new Date(today);
  d.setDate(d.getDate() + offset);
  // Fecha local (la de «today» ya está en ART): toISOString() pasaba al día siguiente de 21:00 a 24:00 ART.
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const nextDow = (dow, from = 1) => {
  for (let i = from; i < from + 8; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    if (d.getDay() === dow) return i;
  }
  return from;
};
const sunday1 = nextDow(0); // próximo domingo
const sunday2 = sunday1 + 7;
const sunday3 = sunday1 + 14;
const friday = nextDow(5, sunday1); // viernes después del primer domingo

// --limpiar: borra solo esta organización y las cuentas @pasada.invalid (nada más).
if (process.argv.includes("--limpiar")) {
  sql(`do $$
declare o uuid := (select id from public.organizations where slug='${SLUG}'); t record;
begin
  set local session_replication_role = replica;
  if o is not null then
    for t in select c.table_schema, c.table_name from information_schema.columns c
      join information_schema.tables x on x.table_schema=c.table_schema and x.table_name=c.table_name and x.table_type='BASE TABLE'
      where c.column_name='org_id' and c.table_schema in ('public','private') loop
      execute format('delete from %I.%I where org_id=$1', t.table_schema, t.table_name) using o;
    end loop;
    delete from public.organizations where id=o;
    -- Sin org_id: quedan huérfanas y la limpieza de la suite e2e las rechaza.
    delete from private.assignment_decline_reasons r where not exists (select 1 from public.assignments a where a.id = r.assignment_id);
    delete from private.auto_loaded r where not exists (select 1 from public.assignments a where a.id = r.assignment_id);
  end if;
  delete from public.profiles where user_id in (select id from auth.users where email like '%@${DOMAIN}');
end $$`);
  // Las cuentas se borran fuera del modo réplica para que Auth limpie sus tablas.
  sql(`delete from auth.users where email like '%@${DOMAIN}'`);
  console.log("Organización de la pasada borrada.");
  if (!process.argv.includes("--cargar")) process.exit(0);
}
if (
  sql(`select count(*) from public.organizations where slug='${SLUG}'`) !== "0"
)
  throw new Error(
    "La organización de la pasada ya existe. Usá --limpiar --cargar para recargarla.",
  );

// ---------------------------------------------------------------------------
// 1. Organización y equipos base
const orgId = sql(
  `insert into public.organizations(name,slug,timezone) values('Iglesia Demo Pasada','${SLUG}','${TZ}') returning id`,
).split("\n")[0];
sql(`select private.ensure_base_teams('${orgId}')`);
const teams = Object.fromEntries(
  must(
    "equipos",
    await service.from("teams").select("id,area_key").eq("org_id", orgId),
  ).map((t) => [t.area_key, t.id]),
);

// ---------------------------------------------------------------------------
// 2. Roles (funciones) por equipo
const roleNames = {
  music: ["Dirección musical", "Voz", "Guitarra", "Bajo", "Batería", "Teclado"],
  sound: ["Operador FOH", "Monitores"],
  stream: ["Operador de stream", "Cámara"],
  multimedia: ["Proyección", "Letras"],
  program: ["Conducción", "Predicación", "Oración", "Anuncios"],
  sound_stream: ["Mezcla de stream"],
};
const roles = {};
for (const [area, names] of Object.entries(roleNames)) {
  const rows = must(
    `roles ${area}`,
    await service
      .from("roles")
      .insert(
        names.map((name) => ({ org_id: orgId, team_id: teams[area], name })),
      )
      .select("id,name"),
  );
  for (const r of rows) roles[`${area}:${r.name}`] = r.id;
}

// ---------------------------------------------------------------------------
// 3. Personas y cuentas
// key, nombre, apellido, áreas [[área, nivel, funciones]], especial, pastor, estado final
const accounts = [
  ["admin", "Laura", "Méndez", [], "admin", false],
  ["pastor", "Ricardo", "Sosa", [], null, true],
  [
    "pastormus",
    "Elena",
    "Ruiz",
    [["music", "collaborator", ["Voz"]]],
    null,
    true,
  ],
  ["rprog", "Martín", "Giménez", [["program", "responsible", ["Conducción"]]]],
  ["iprog", "Sofía", "Navarro", [["program", "collaborator", ["Anuncios"]]]],
  [
    "iprogvivo",
    "Diego",
    "Paredes",
    [["program", "collaborator", ["Conducción"]]],
  ],
  ["suplente", "Valeria", "Ortiz", [["program", "collaborator", ["Oración"]]]],
  [
    "rsonido",
    "Pablo",
    "Ferreyra",
    [["sound", "responsible", ["Operador FOH"]]],
  ],
  [
    "rmus",
    "Carla",
    "Domínguez",
    [["music", "responsible", ["Dirección musical", "Voz"]]],
  ],
  ["imus", "Tomás", "Benítez", [["music", "collaborator", ["Guitarra"]]]],
  [
    "imusfac",
    "Julieta",
    "Romero",
    [["music", "collaborator", ["Voz", "Teclado"]]],
  ],
  [
    "rmulti",
    "Andrés",
    "Molina",
    [["multimedia", "responsible", ["Proyección"]]],
  ],
  [
    "rtrans",
    "Lucía",
    "Herrera",
    [["stream", "responsible", ["Operador de stream"]]],
  ],
  [
    "rsstream",
    "Facundo",
    "Ríos",
    [["sound_stream", "responsible", ["Mezcla de stream"]]],
  ],
  [
    "idos",
    "Camila",
    "Acosta",
    [
      ["multimedia", "collaborator", ["Letras"]],
      ["sound", "collaborator", ["Monitores"]],
    ],
  ],
  ["juan1", "Juan", "Pérez", [["music", "collaborator", ["Bajo"]]]],
  ["juan2", "Juan", "Pérez", [["sound", "collaborator", ["Monitores"]]]],
  ["pendiente", "Nora", "Castro", []],
  // Aprobada, sin equipo y con el perfil sin completar: va a /completar-perfil.
  ["nueva", "Alma", "Pereyra", []],
  ["suspendida", "Inés", "Vidal", [["multimedia", "collaborator", ["Letras"]]]],
  ["eliminada", "Raúl", "Quiroga", [["stream", "collaborator", ["Cámara"]]]],
];
const noAccount = [
  ["Marcos", "Silva", "music", ["Voz"]],
  ["Paula", "Gómez", "music", ["Teclado"]],
  ["Hugo", "Medina", "music", ["Batería"]],
  ["Gabriela", "Paz", "music", ["Bajo"]],
  ["Rocío", "Luna", "multimedia", ["Proyección"]],
  ["Esteban", "Cruz", "sound", ["Operador FOH"]],
  ["Florencia", "Aguirre", "stream", ["Cámara"]],
  ["Nicolás", "Vega", "program", ["Oración", "Predicación"]],
];

const people = {};
const addPerson = async (key, first, last, areas, email) => {
  const p = must(
    `persona ${key}`,
    await service
      .from("people")
      .insert({ org_id: orgId, first_name: first, last_name: last })
      .select("id")
      .single(),
  );
  people[key] = p.id;
  if (email)
    must(
      `contacto ${key}`,
      await service
        .from("person_contacts")
        .insert({ org_id: orgId, person_id: p.id, email }),
    );
  for (const [area, , fns] of areas) {
    must(
      `equipo ${key}`,
      await service
        .from("team_memberships")
        .insert({ org_id: orgId, team_id: teams[area], person_id: p.id }),
    );
    for (const fn of fns)
      must(
        `función ${key}`,
        await service.from("team_member_roles").insert({
          org_id: orgId,
          team_id: teams[area],
          person_id: p.id,
          role_id: roles[`${area}:${fn}`],
        }),
      );
  }
};
for (const [first, last, area, fns] of noAccount)
  await addPerson(
    `${first} ${last}`,
    first,
    last,
    [[area, "collaborator", fns]],
    null,
  );

const creds = {};
const users = {};
for (const [key, first, last, areas] of accounts) {
  const email = `${key}@${DOMAIN}`;
  const password = randomBytes(18).toString("base64url") + "aA1!";
  const created = must(
    `cuenta ${key}`,
    await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: `${first} ${last}` },
    }),
  );
  users[key] = created.user.id;
  creds[key] = { email, password, name: `${first} ${last}` };
  await addPerson(key, first, last, areas, email);
  must(
    `perfil ${key}`,
    await service
      .from("profiles")
      .update({
        first_name: first,
        last_name: last,
        display_name: `${first} ${last}`,
        profile_completed_at:
          key === "pendiente" || key === "nueva"
            ? null
            : new Date().toISOString(),
        welcomed_at: new Date().toISOString(),
      })
      .eq("user_id", created.user.id),
  );
  must(
    `membresía ${key}`,
    await service
      .from("memberships")
      .insert({ org_id: orgId, user_id: created.user.id, status: "pending" }),
  );
}
// Stable path outside the repo: the system temp dir is cleaned, and the next
// pass would be left without the fictitious accounts' passwords.
const credsFile =
  process.env.PASADA_CREDS_FILE ??
  join(homedir(), ".cache", "cronounidos", "pasada-android-creds.json");
mkdirSync(dirname(credsFile), { recursive: true, mode: 0o700 });
writeFileSync(credsFile, JSON.stringify(creds, null, 2), { mode: 0o600 });
chmodSync(credsFile, 0o600);

// Primer admin: las mismas filas que el arranque confiable.
sql(`update public.memberships set status='approved' where org_id='${orgId}' and user_id='${users.admin}';
update public.profiles set org_id='${orgId}', person_id='${people.admin}', approved_at=now() where user_id='${users.admin}';
insert into public.permission_grants(org_id,subject_user_id,permission) values('${orgId}','${users.admin}','administer');
insert into public.special_roles(org_id,user_id,role) values('${orgId}','${users.admin}','admin');`);

const sessions = {};
const as = async (key) => {
  if (sessions[key]) return sessions[key];
  const c = createClient(status.API_URL, anonKey, opts);
  must(
    `ingreso ${key}`,
    await c.auth.signInWithPassword({
      email: creds[key].email,
      password: creds[key].password,
    }),
  );
  sessions[key] = c;
  return c;
};
const rpc = async (key, fn, args) =>
  must(`${key} → ${fn}`, await (await as(key)).rpc(fn, args));

// Accesos por Administración (save_member_access), como en la app.
for (const [key, , , areas, special = null, pastor = false] of accounts) {
  if (key === "admin" || key === "pendiente") continue;
  await rpc("admin", "save_member_access", {
    p_org: orgId,
    p_user: users[key],
    p_person: people[key],
    p_special: special,
    p_areas: areas.map(([area, level]) => ({ team: teams[area], level })),
    p_pastor: pastor,
  });
}
// Facultades de integrantes.
for (const [key, area, faculty] of [
  ["iprogvivo", "program", "operate_live"],
  ["suplente", "program", "operate_live"],
  ["imusfac", "music", "assign"],
  ["imusfac", "music", "confirm"],
])
  await rpc("admin", "set_member_faculty", {
    p_org: orgId,
    p_team: teams[area],
    p_user: users[key],
    p_faculty: faculty,
    p_enabled: true,
  });

// ---------------------------------------------------------------------------
// 4. Biblioteca: tipos, serie, mensajes, anuncios, recursos y canciones
const meetingTypes = Object.fromEntries(
  must(
    "tipos de reunión",
    await service
      .from("meeting_types")
      .insert([
        { org_id: orgId, name: "Culto dominical", color: "#2F5D8A" },
        { org_id: orgId, name: "Encuentro", color: "#8A4F2F" },
        { org_id: orgId, name: "Reunión especial", color: "#4F7A3A" },
      ])
      .select("id,name"),
  ).map((t) => [t.name, t.id]),
);
const blockTypes = Object.fromEntries(
  must(
    "tipos de bloque",
    await service
      .from("block_types")
      .insert(
        [
          "Alabanza",
          "Mensaje",
          "Bienvenida",
          "Anuncios",
          "Oración",
          "Ofrenda",
          "Santa Cena",
          "Prueba de sonido",
        ].map((name) => ({ org_id: orgId, name, field_schema_json: [] })),
      )
      .select("id,name"),
  ).map((t) => [t.name, t.id]),
);
const series = must(
  "serie",
  await service
    .from("series")
    .insert({ org_id: orgId, title: "Raíces" })
    .select("id")
    .single(),
).id;
const messages = must(
  "mensajes",
  await service
    .from("messages")
    .insert([
      { org_id: orgId, series_id: series, title: "Raíces profundas" },
      { org_id: orgId, series_id: series, title: "Tierra buena" },
      { org_id: orgId, title: "La mesa larga" },
    ])
    .select("id,title"),
);
const announcements = must(
  "anuncios",
  await service
    .from("announcements")
    .insert([
      {
        org_id: orgId,
        title: "Retiro de jóvenes",
        description: "Inscripción abierta hasta fin de mes.",
      },
      {
        org_id: orgId,
        title: "Colecta de alimentos",
        description: "Traer alimentos no perecederos.",
      },
      {
        org_id: orgId,
        title: "Bautismos",
        description: "Charla previa el sábado a las 17.",
      },
    ])
    .select("id"),
);
const resources = must(
  "recursos",
  await service
    .from("resources")
    .insert([
      {
        org_id: orgId,
        title: "Video de bienvenida",
        url: "https://example.org/pasada/bienvenida",
        resource_type: "video",
      },
      {
        org_id: orgId,
        title: "Fondo de pantalla",
        url: "https://example.org/pasada/fondo",
        resource_type: "image",
      },
    ])
    .select("id"),
);

const words1 = [
  "Luz",
  "Camino",
  "Gracia",
  "Río",
  "Fuego",
  "Voz",
  "Casa",
  "Pan",
  "Mar",
  "Monte",
  "Cielo",
  "Raíz",
];
const words2 = [
  "de la mañana",
  "eterno",
  "que sana",
  "de paz",
  "nuevo",
  "abierto",
  "sereno",
  "del valle",
  "en calma",
  "de gloria",
];
const artists = [
  "Banda de prueba",
  "Coro de ejemplo",
  "Artista ficticio",
  "Grupo Demo",
  null,
];
const lyricsFor = (t) =>
  `Verso 1\n${t} que nos encuentra\ncada día en el camino.\nEsta letra es inventada\npara la pasada de prueba.\n\nCoro\nCantamos ${t.toLowerCase()},\ncantamos sin apuro.\n\nVerso 2\nLas líneas siguen un orden\ny entran en la pantalla.`;
const songRows = [];
for (let i = 0; i < 60; i++) {
  const title = `${words1[i % 12]} ${words2[(i * 7) % 10]}${i >= 50 ? " (versión acústica)" : ""}`;
  const id = await rpc("rmus", "add_library_song", {
    p_org: orgId,
    p_title: title,
    p_artist: artists[i % artists.length],
    p_tag: "music",
  });
  const patch = {};
  if (i % 3 !== 2)
    patch.youtube_url = `https://www.youtube.com/watch?v=${b62(`yt${i}`, 11)}`;
  if (i % 2 === 0)
    patch.spotify_url = `https://open.spotify.com/track/${b62(`sp${i}`, 22)}`;
  if (i % 4 !== 3) patch.bpm = 60 + ((i * 13) % 90);
  if (i % 5 === 0)
    patch.lyrics_url = `https://letras.example.org/pasada/${hex(title, 8)}`;
  songRows.push({ id, title });
  if (Object.keys(patch).length)
    must(
      `datos canción ${i}`,
      await service.from("songs").update(patch).eq("id", id),
    );
  if (i < 25)
    await rpc("rmus", "save_song_lyrics", {
      p_org: orgId,
      p_song: id,
      p_lyrics: lyricsFor(title),
    });
}
const songIds = must(
  "canciones",
  await service
    .from("songs")
    .select("id,title")
    .eq("org_id", orgId)
    .order("title"),
).map((s) => s.id);

// ---------------------------------------------------------------------------
// 5. Programas
const meta = (
  title,
  offset,
  time,
  type = "Culto dominical",
  seriesId = null,
) => ({
  title,
  date: day(offset),
  startLocalTime: time,
  timezone: TZ,
  meetingTypeId: meetingTypes[type],
  seriesId,
});
const resp = (key, area, fn) => ({
  assignmentId: null,
  personId: people[key],
  teamId: teams[area],
  roleId: roles[`${area}:${fn}`],
});
const block = (name, minutes, extra = {}) => ({
  id: null,
  clientKey: randomUUID(),
  blockTypeId: blockTypes[extra.type] ?? null,
  teamId: extra.team ? teams[extra.team] : null,
  name,
  durationSeconds: extra.kind === "header" ? 0 : minutes * 60,
  visibility: extra.visibility ?? "public",
  kind: extra.kind ?? "activity",
  notes: extra.notes ?? "",
  liveNote: extra.liveNote ?? "",
  fieldSchema: [],
  customFields: {},
  songIds: extra.songs ?? [],
  songKeys: extra.songKeys ?? {},
  announcementIds: extra.announcements ?? [],
  messageIds: extra.messages ?? [],
  resourceIds: extra.resources ?? [],
  responsibles: extra.responsibles ?? [],
  guests: extra.guests ?? [],
  parts: (extra.parts ?? []).map(([title, min, personKey, note = ""]) => ({
    clientKey: randomUUID(),
    title,
    personId: personKey ? people[personKey] : null,
    durationSeconds: min * 60,
    note,
    areaNotes: {},
  })),
  subactivities: (extra.subs ?? []).map(
    ([title, area, offset, min, notes = ""]) => ({
      clientKey: randomUUID(),
      title,
      teamId: area ? teams[area] : null,
      personId: null,
      offsetSeconds: offset * 60,
      durationSeconds: min * 60,
      notes,
      fieldSchema: [],
      customFields: {},
    }),
  ),
});
const version = async (meeting) =>
  must(
    "versión",
    await service.from("meetings").select("version").eq("id", meeting).single(),
  ).version;
const createMeeting = async (key, metadata) =>
  (
    await rpc(key, "create_editor_meeting", {
      p_org: orgId,
      p_metadata: metadata,
      p_template: null,
    })
  ).meetingId;
const save = async (key, meeting, metadata, blocks, publish) =>
  rpc(key, publish ? "publish_editor_snapshot" : "save_editor_snapshot", {
    p_meeting: meeting,
    p_expected_version: await version(meeting),
    p_metadata: metadata,
    p_blocks: blocks,
  });

const worshipSongs = songIds.slice(0, 5);
const sundayBlocks = () => [
  block("Previa", 0, { kind: "header" }),
  block("Prueba de sonido", 30, {
    type: "Prueba de sonido",
    team: "sound",
    visibility: "internal",
    notes: "Llegar 45 minutos antes. Revisar inalámbricos y monitores.",
    responsibles: [resp("rsonido", "sound", "Operador FOH")],
  }),
  block("Culto", 0, { kind: "header" }),
  block("Bienvenida", 5, {
    type: "Bienvenida",
    team: "program",
    liveNote: "Saludar a quienes miran el stream",
    responsibles: [resp("rprog", "program", "Conducción")],
  }),
  block("Alabanza y adoración", 25, {
    type: "Alabanza",
    team: "music",
    notes:
      "Cinco canciones. Tonos acordados en el ensayo del jueves.\nEntrada suave con teclado.",
    liveNote: "Pasar a la oración sin cortar la música",
    songs: worshipSongs,
    songKeys: Object.fromEntries(
      worshipSongs.map((s, i) => [s, ["Re", "Sol", "La", "Mi", "Do#m"][i]]),
    ),
    responsibles: [
      resp("rmus", "music", "Dirección musical"),
      resp("imus", "music", "Guitarra"),
      resp("juan1", "music", "Bajo"),
      resp("Hugo Medina", "music", "Batería"),
      resp("Paula Gómez", "music", "Teclado"),
    ],
    subs: [
      [
        "Letras en pantalla",
        "multimedia",
        0,
        25,
        "Seguir el orden de la lista.",
      ],
      ["Mezcla del stream", "sound_stream", 0, 25],
    ],
  }),
  block("Oración pastoral", 5, {
    type: "Oración",
    team: "program",
    responsibles: [resp("suplente", "program", "Oración")],
  }),
  block("Anuncios", 7, {
    type: "Anuncios",
    team: "program",
    announcements: announcements.map((a) => a.id),
    resources: [resources[0].id],
    responsibles: [resp("iprog", "program", "Anuncios")],
  }),
  block("Ofrenda", 5, { type: "Ofrenda", team: "program" }),
  block("Mensaje: Raíces profundas", 40, {
    type: "Mensaje",
    team: "program",
    messages: [messages[0].id],
    guests: [{ name: "Pastor invitado Ramiro Luque", role: "Predicación" }],
    notes: "Proyectar el versículo al comienzo y al cierre.",
    parts: [
      ["Lectura", 5, "Nicolás Vega"],
      ["Predicación", 30, null, "Con presentación"],
      ["Llamado", 5, "pastor"],
    ],
  }),
  block("Santa Cena", 10, {
    type: "Santa Cena",
    team: "program",
    visibility: "public",
    parts: [
      ["Pan", 5, "pastor"],
      ["Copa", 5, "pastor"],
    ],
    songs: [songIds[5]],
  }),
  block("Tiempo libre", 5, { kind: "free" }),
  block("Cierre y bendición", 5, {
    type: "Oración",
    team: "program",
    responsibles: [resp("rprog", "program", "Conducción")],
  }),
];

const created = {};
// 5.1 Domingo completo, publicado.
{
  const m = meta(
    "Domingo completo",
    sunday1,
    "10:00",
    "Culto dominical",
    series,
  );
  const id = await createMeeting("rprog", m);
  await save("rprog", id, m, sundayBlocks(), true);
  created.domingo = id;
}
// 5.2 Domingo con cambios: publicado y después con un borrador distinto.
{
  const m = meta(
    "Domingo con cambios",
    sunday2,
    "10:00",
    "Culto dominical",
    series,
  );
  const id = await createMeeting("rprog", m);
  const blocks = sundayBlocks();
  await save("rprog", id, m, blocks, true);
  // Borrador con cambios sin publicar: otra hora, un bloque menos y uno nuevo.
  const changed = sundayBlocks().filter((b) => b.name !== "Ofrenda");
  changed.splice(4, 0, block("Testimonio", 8, { team: "program" }));
  await save("rprog", id, { ...m, startLocalTime: "10:30" }, changed, false);
  created.cambios = id;
}
// 5.3 Encuentro de dos días: dos reuniones.
for (const [n, off] of [
  [1, friday],
  [2, friday + 1],
]) {
  const m = meta(
    `Encuentro · día ${n}`,
    off,
    n === 1 ? "19:30" : "10:00",
    "Encuentro",
  );
  const id = await createMeeting("rprog", m);
  await save(
    "rprog",
    id,
    m,
    [
      block("Recepción y acreditación", 30, {
        team: "program",
        visibility: "internal",
      }),
      block("Alabanza", 30, {
        type: "Alabanza",
        team: "music",
        songs: songIds.slice(10 + n * 5, 15 + n * 5),
      }),
      block(`Plenaria ${n}`, 60, {
        type: "Mensaje",
        team: "program",
        guests: [{ name: "Oradora invitada Marta Ibáñez", role: "Plenaria" }],
      }),
      block("Talleres", 45, {
        team: "program",
        subs: [
          ["Taller de música", "music", 0, 45],
          ["Taller de multimedia", "multimedia", 0, 45],
          ["Taller de sonido", "sound", 0, 45],
        ],
      }),
      block("Cierre", 15, { team: "program" }),
    ],
    n === 1,
  );
  created[`encuentro${n}`] = id;
}
// 5.4 Reunión al límite: 200 actividades que suman 1440 minutos, borrador.
{
  const m = meta("Reunión al límite", sunday3 + 6, "00:00", "Reunión especial");
  const id = await createMeeting("rprog", m);
  const blocks = Array.from({ length: 200 }, (_, i) =>
    block(`Actividad ${String(i + 1).padStart(3, "0")}`, i < 40 ? 8 : 7, {
      team: ["program", "music", "sound", "multimedia", "stream"][i % 5],
    }),
  );
  await save("rprog", id, m, blocks, false);
  created.limite = id;
}
// 5.5 Reunión pasada (publicada) para historial; el cierre y la devolución se hacen en E9.
{
  const m = meta("Reunión pasada", -6, "10:00");
  const id = await createMeeting("rprog", m);
  await save("rprog", id, m, sundayBlocks().slice(2, 8), true).catch(async () =>
    save("admin", id, m, sundayBlocks().slice(2, 8), true),
  );
  created.pasada = id;
}
// 5.6 Reunión que se cancela.
{
  const m = meta("Reunión cancelada", sunday3, "18:00", "Reunión especial");
  const id = await createMeeting("rprog", m);
  await save(
    "rprog",
    id,
    m,
    [block("Bienvenida", 10, { team: "program" })],
    true,
  );
  await rpc("rprog", "cancel_editor_meeting", {
    p_meeting: id,
    p_expected_version: await version(id),
  });
  created.cancelada = id;
}
// 5.7 Programa paralelo (niños) del domingo completo.
created.paralelo = await rpc("rprog", "create_parallel_program", {
  p_parent: created.domingo,
  p_name: "Niños",
  p_start: "10:30",
});
// 5.8 Ensayo de Música.
created.ensayo = (
  await rpc("rmus", "create_team_rehearsal", {
    p_team: teams.music,
    p_metadata: {
      title: "Ensayo del jueves",
      date: day(nextDow(4)),
      startLocalTime: "20:00",
      timezone: TZ,
    },
  })
).id;

// ---------------------------------------------------------------------------
// 6. Puestos y cobertura del Domingo completo
const positions = [
  ["music", "Dirección musical", "critical", 1],
  ["music", "Voz", "required", 3],
  ["music", "Batería", "critical", 1],
  ["music", "Teclado", "required", 1],
  ["sound", "Operador FOH", "critical", 1],
  ["sound", "Monitores", "optional", 1],
  ["stream", "Operador de stream", "critical", 1],
  ["stream", "Cámara", "required", 1],
  ["multimedia", "Proyección", "critical", 1],
  ["multimedia", "Letras", "required", 1],
  ["sound_stream", "Mezcla de stream", "required", 1],
];
for (const [area, fn, priority, quantity] of positions)
  await rpc("rprog", "configure_meeting_position", {
    p_meeting: created.domingo,
    p_version: await version(created.domingo),
    p_team: teams[area],
    p_role: roles[`${area}:${fn}`],
    p_priority: priority,
    p_quantity: quantity,
  }).catch(async () =>
    rpc("admin", "configure_meeting_position", {
      p_meeting: created.domingo,
      p_version: await version(created.domingo),
      p_team: teams[area],
      p_role: roles[`${area}:${fn}`],
      p_priority: priority,
      p_quantity: quantity,
    }),
  );
const staffing = [
  // área, función, índice, persona, quién cubre, estado
  ["music", "Dirección musical", 1, "rmus", "rmus", "confirmed"],
  ["music", "Voz", 1, "pastormus", "rmus", "confirmed"],
  ["music", "Voz", 2, "imusfac", "rmus", "pending"],
  ["music", "Voz", 3, "Marcos Silva", "rmus", "unavailable"],
  ["music", "Batería", 1, "Hugo Medina", "rmus", "confirmed"],
  ["sound", "Operador FOH", 1, "rsonido", "rsonido", "confirmed"],
  ["sound", "Monitores", 1, "juan2", "rsonido", "pending"],
  ["stream", "Operador de stream", 1, "rtrans", "rtrans", "confirmed"],
  ["multimedia", "Proyección", 1, "Rocío Luna", "rmulti", "pending"],
  ["multimedia", "Letras", 1, "idos", "rmulti", "pending"],
];
for (const [area, fn, idx, person, by, st] of staffing) {
  const pos = must(
    "puesto",
    await service
      .from("meeting_required_positions")
      .select("id")
      .eq("meeting_id", created.domingo)
      .eq("role_id", roles[`${area}:${fn}`])
      .eq("quantity_index", idx)
      .single(),
  ).id;
  await rpc(by, "staff_meeting_position", {
    p_position: pos,
    p_version: await version(created.domingo),
    p_person: people[person],
    p_expected: null,
    p_status: null,
    p_responded_at: null,
  });
  if (st !== "pending") {
    const a = must(
      "asignación",
      await service
        .from("assignments")
        .select("id")
        .eq("position_id", pos)
        .single(),
    ).id;
    const actor = creds[person] ? person : by;
    await rpc(actor, "confirm_assignment", {
      p_assignment: a,
      p_status: st,
      p_reason: st === "unavailable" ? "Viajo ese fin de semana" : null,
    }).catch(() => null);
  }
}

// ---------------------------------------------------------------------------
// 7. Actividad: notas, pedidos, tareas, material, enlaces, disponibilidad, cambios
const domingoBlocks = must(
  "bloques",
  await service
    .from("meeting_blocks")
    .select("id,name,client_key,revision_id")
    .eq(
      "revision_id",
      must(
        "revisión",
        await service
          .from("meetings")
          .select("published_revision_id")
          .eq("id", created.domingo)
          .single(),
      ).published_revision_id,
    ),
);
const bid = (name) => domingoBlocks.find((b) => b.name === name)?.client_key;
const soft = async (label, fn) => {
  try {
    await fn();
  } catch (e) {
    console.warn(`(omitido) ${label}: ${e.message}`);
  }
};
await soft("nota de equipo", async () => {
  const note = await rpc("rmus", "create_team_note", {
    p_org: orgId,
    p_meeting: created.domingo,
    p_teams: [teams.music],
    p_mentions: [],
    p_body: "Ensayamos el jueves 20 h. Traer la lista impresa.",
  });
  await rpc("imus", "reply_team_note", { p_note: note, p_body: "Ahí estaré." });
});
await soft("nota a dos equipos", () =>
  rpc("rprog", "create_team_note", {
    p_org: orgId,
    p_meeting: created.domingo,
    p_teams: [teams.sound, teams.stream],
    p_mentions: [],
    p_body: "El mensaje lleva video al minuto 10: coordinar audio del stream.",
  }),
);
await soft("pedido a Sonido", () =>
  rpc("rprog", "create_request", {
    p_meeting: created.domingo,
    p_to_team: teams.sound,
    p_to_user: null,
    p_body: "Necesitamos un micrófono extra para el invitado.",
  }),
);
await soft("tarea de área", async () => {
  const t = await rpc("rmulti", "save_area_task", {
    p_meeting: created.domingo,
    p_team: teams.multimedia,
    p_task: null,
    p_title: "Preparar letras del domingo",
    p_note: "Usar la plantilla nueva.",
    p_required: true,
    p_assignees: [people.idos, people.rmulti],
    p_responsible: people.rmulti,
  });
  await rpc("rmulti", "set_area_task_due", {
    p_task: t,
    p_due: day(sunday1 - 1),
  });
});
await soft("material de alabanza", () =>
  rpc("rmus", "add_material_note", {
    p_meeting: created.domingo,
    p_block: bid("Alabanza y adoración"),
    p_title: "Orden de la lista",
    p_lyrics: "1. Entrada suave\n2. Subir en el coro\n3. Final a capella",
  }),
);
await soft("enlace de bloque", () =>
  rpc("rmulti", "add_block_link", {
    p_meeting: created.domingo,
    p_block: bid("Mensaje: Raíces profundas"),
    p_label: "Presentación del mensaje",
    p_url: "https://docs.example.org/pasada/mensaje",
  }),
);
await soft("líder de participación", () =>
  rpc("rmus", "set_participation_lead", {
    p_meeting: created.domingo,
    p_team: teams.music,
    p_person: people.pastormus,
  }),
);
await soft("pedido de disponibilidad", () =>
  rpc("rmus", "request_availability", {
    p_team: teams.music,
    p_dates: [day(sunday2), day(sunday3)],
    p_people: [people.imus, people.juan1, people.imusfac],
  }),
);
await soft("respuesta de disponibilidad", () =>
  rpc("juan1", "respond_availability", {
    p_team: teams.music,
    p_date: day(sunday3),
    p_response: "cannot",
  }),
);
await soft("pedido de cambio", async () => {
  const a = must(
    "asignación imusfac",
    await service
      .from("assignments")
      .select("id")
      .eq("meeting_id", created.domingo)
      .eq("person_id", people.imusfac)
      .limit(1)
      .single(),
  ).id;
  await rpc("imusfac", "request_swap", {
    p_assignment: a,
    p_person: people.imus,
    p_note: "Tengo un compromiso familiar.",
  });
});
await soft("predicador oculto", () =>
  rpc("admin", "set_message_preacher", {
    p_message: messages[1].id,
    p_person: people.pastor,
    p_hidden: true,
    p_clear: false,
  }),
);

// ---------------------------------------------------------------------------
// 8. Estados de cuenta finales
await rpc("admin", "set_member_status", {
  p_org: orgId,
  p_user: users.suspendida,
  p_status: "suspended",
});
await soft("eliminada", () =>
  rpc("admin", "delete_member_account", {
    p_org: orgId,
    p_user: users.eliminada,
    p_confirm: true,
  }),
);

// ---------------------------------------------------------------------------
// 9. Datos «a vencer» para los pg_cron cortos y los 4 estados de «Respuestas».
// Fechas relativas a ESTE momento (ART). Receta del cron: docs/SETUP.md.
// Ventanas reales de las migraciones: recordatorio pendiente = hasta 3 días;
// «Aún no lo sé» = 7 y 2 días; aviso a Programación = a 2 días; ninguna sale si la
// reunión empieza en menos de 24 h (por eso las reuniones van a las 23:30).
const cronData = {};
const mkPublished = async (title, offset, time = "23:30") => {
  const m = meta(title, offset, time);
  const id = await createMeeting("rprog", m);
  await save(
    "rprog",
    id,
    m,
    [block("Ensayo corto", 30, { team: "music" })],
    true,
  );
  return id;
};
const staffGuitar = async (meetingId, personKey, status, note) => {
  const args = {
    p_meeting: meetingId,
    p_team: teams.music,
    p_role: roles["music:Guitarra"],
    p_priority: "required",
    p_quantity: 1,
  };
  await rpc("rprog", "configure_meeting_position", {
    ...args,
    p_version: await version(meetingId),
  });
  const pos = must(
    "puesto",
    await service
      .from("meeting_required_positions")
      .select("id")
      .eq("meeting_id", meetingId)
      .eq("role_id", roles["music:Guitarra"])
      .single(),
  ).id;
  await rpc("rmus", "staff_meeting_position", {
    p_position: pos,
    p_version: await version(meetingId),
    p_person: people[personKey],
    p_expected: null,
    p_status: null,
    p_responded_at: null,
  });
  const a = must(
    "asignación",
    await service
      .from("assignments")
      .select("id")
      .eq("position_id", pos)
      .single(),
  ).id;
  if (status !== "pending")
    await rpc(personKey, "confirm_assignment", {
      p_assignment: a,
      p_status: status,
      p_reason: status === "unavailable" ? "Viajo ese fin de semana" : null,
    });
  if (note)
    await rpc("rmus", "set_assignment_note", { p_assignment: a, p_note: note });
  return a;
};
// Los avisos que dispara el propio fixture se borran: los tiene que emitir el cron.
const clearCronNotices = (assignmentId) =>
  sql(
    `delete from public.assignment_notifications where assignment_id='${assignmentId}' and kind::text in ('reminder_pending','planner_unsure_pending','planner_unavailable_response')`,
  );

// Int. Música (imus): un estado por asignación (pendiente, «Aún no lo sé», confirmado, «No puedo»).
await soft("cron: reunión de mañana (imus pendiente)", async () => {
  cronData.manana = await mkPublished("Ensayo de mañana", 1);
  cronData.mananaAsignacion = await staffGuitar(
    cronData.manana,
    "imus",
    "pending",
  );
  clearCronNotices(cronData.mananaAsignacion);
});
await soft("cron: reunión a 7 días (imus «Aún no lo sé» + nota)", async () => {
  cronData.dias7 = await mkPublished("Ensayo a 7 días", 7);
  cronData.dias7Asignacion = await staffGuitar(
    cronData.dias7,
    "imus",
    "unsure",
    "Confirmame antes del jueves si podés.",
  );
  clearCronNotices(cronData.dias7Asignacion);
});
await soft("cron: reunión a 2 días (juan1 «Aún no lo sé»)", async () => {
  cronData.dias2 = await mkPublished("Ensayo a 2 días", 2);
  cronData.dias2Asignacion = await staffGuitar(
    cronData.dias2,
    "juan1",
    "unsure",
    "Necesitamos tu respuesta.",
  );
  clearCronNotices(cronData.dias2Asignacion);
});
await soft("respuestas: imus confirmado", async () => {
  cronData.confirmada = await mkPublished("Ensayo confirmado", 10);
  await staffGuitar(cronData.confirmada, "imus", "confirmed");
});
await soft("respuestas: imus «No puedo»", async () => {
  cronData.noPuedo = await mkPublished("Ensayo con «No puedo»", 12);
  await staffGuitar(cronData.noPuedo, "imus", "unavailable");
});
// Tareas. due_date es una FECHA (sin hora): el aviso «víspera» sale a las 17:00 ART
// del día anterior y el «vencida» pasada la medianoche del día de vencimiento.
await soft("cron: tareas por vencer y vencida", async () => {
  const mk = (title) =>
    rpc("rmulti", "save_area_task", {
      p_meeting: cronData.manana,
      p_team: teams.multimedia,
      p_task: null,
      p_title: title,
      p_note: null,
      p_required: true,
      p_assignees: [people.idos, people.rmulti],
      p_responsible: people.rmulti,
    });
  const eve = await mk("Tarea con víspera");
  await rpc("rmulti", "set_area_task_due", { p_task: eve, p_due: day(1) });
  const late = await mk("Tarea vencida");
  sql(
    `begin; set local session_replication_role = replica; update public.area_tasks set due_date='${day(-1)}' where id='${late}'; commit`,
  );
  cronData.tareas = { victima: eve, vencida: late };
});
// Reuniones cerradas: una hace 50 h (su aviso caduca) y otra hace 10 min (feedback).
const mkClosed = async (title, interval) => {
  const id = await mkPublished(title, 0, "10:00");
  sql(
    `begin; set local session_replication_role = replica; update public.meetings set status='finished', closed_at=now()-interval '${interval}' where id='${id}'; commit`,
  );
  return id;
};
await soft("cron: reunión cerrada hace 50 h con aviso", async () => {
  cronData.cerrada50h = await mkClosed("Reunión cerrada hace 50 h", "50 hours");
  sql(
    `insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json) values ('${orgId}','${users.imus}','${cronData.cerrada50h}','meeting_closed','{"title":"Reunión cerrada hace 50 h"}')`,
  );
});
await soft("cron: reunión cerrada hace 10 min (feedback)", async () => {
  cronData.cerrada10m = await mkClosed(
    "Reunión cerrada hace 10 min",
    "10 minutes",
  );
});

console.log(
  JSON.stringify(
    {
      org: orgId,
      cuentas: Object.keys(creds).length,
      personasSinCuenta: noAccount.length,
      canciones: songIds.length,
      reuniones: created,
      credenciales: credsFile,
      cron: cronData,
    },
    null,
    2,
  ),
);
