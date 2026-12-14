// Shared helpers for the local load and concurrency tests.
// Every entry point calls localStack() first: it refuses anything that is not
// the local Supabase stack on 127.0.0.1:54321/54322.
import { execFileSync, spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { localPostgresEnvironment } from "../lib/local-postgres.mjs";

export const ORG_SLUG = "crono-load";
export const EMAIL = (i) =>
  `load-${String(i).padStart(3, "0")}@cronounidos.invalid`;
// User 0 administers, 1-2 operate live, 3-5 plan, 6+ are members.
export const ROLE = {
  admin: 0,
  operators: [1, 2],
  planners: [3, 4, 5],
  firstMember: 6,
};
export const MAX_MEMBERS = 100;
export const TZ = "America/Argentina/Buenos_Aires";

export function localStack() {
  let status;
  try {
    status = JSON.parse(
      execFileSync("supabase", ["status", "-o", "json"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
  } catch {
    throw new Error(
      "No se pudo leer `supabase status`. Iniciá el stack local.",
    );
  }
  if (status.API_URL !== "http://127.0.0.1:54321")
    throw new Error("Solo se admite Supabase local en 127.0.0.1:54321.");
  const env = localPostgresEnvironment(status.DB_URL);
  if (!status.JWT_SECRET || !status.PUBLISHABLE_KEY || !status.SERVICE_ROLE_KEY)
    throw new Error("Faltan claves del stack local.");
  return {
    url: status.API_URL,
    db: status.DB_URL,
    env,
    publishable: status.PUBLISHABLE_KEY,
    service: status.SERVICE_ROLE_KEY,
    jwtSecret: status.JWT_SECRET,
  };
}

export function psql(stack, sql) {
  return execFileSync(
    "psql",
    ["--no-psqlrc", stack.db, "-v", "ON_ERROR_STOP=1", "-qAt", "-c", sql],
    { encoding: "utf8", env: stack.env },
  ).trim();
}

// Runs SQL in a separate psql process; resolves when it exits.
export function psqlAsync(stack, sql) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "psql",
      ["--no-psqlrc", stack.db, "-v", "ON_ERROR_STOP=1", "-qAt", "-c", sql],
      { env: stack.env, stdio: ["ignore", "pipe", "pipe"] },
    );
    let err = "";
    child.stderr.on("data", (d) => (err += d));
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(err)),
    );
  });
}

const b64url = (v) => Buffer.from(v).toString("base64url");

// HS256 access token for the local stack only. It skips GoTrue's sign-in
// endpoint (measured separately by login-burst.mjs); every later request still
// goes through Kong, PostgREST/GoTrue and RLS exactly as a real session does.
export function mintToken(stack, user, ttl = 3600) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(
    JSON.stringify({
      iss: `${stack.url}/auth/v1`,
      sub: user.id,
      aud: "authenticated",
      role: "authenticated",
      email: user.email,
      aal: "aal1",
      amr: [{ method: "password", timestamp: now }],
      is_anonymous: false,
      iat: now,
      exp: now + ttl,
    }),
  );
  const sig = createHmac("sha256", stack.jwtSecret)
    .update(`${head}.${body}`)
    .digest("base64url");
  return `${head}.${body}.${sig}`;
}

export function rpcClient(stack, token) {
  return createClient(stack.url, stack.publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
    realtime: { params: { eventsPerSecond: 50 } },
  });
}

// Builds the exact cookies @supabase/ssr writes for a session.
export async function sessionCookie(stack, user, token) {
  const jar = new Map();
  const client = createServerClient(stack.url, stack.publishable, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await client.auth.setSession({
    access_token: token,
    refresh_token: `load-${user.id}`,
  });
  if (error) throw new Error(`setSession ${user.email}: ${error.message}`);
  return [...jar].map(([n, v]) => `${n}=${v}`).join("; ");
}

// Idempotent fixture: one fictitious org with admin, operators, planners and
// members. Users are created once and reused; nothing outside the org changes.
export async function ensureFixture(stack, members = MAX_MEMBERS) {
  const admin = createClient(stack.url, stack.service, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const total = ROLE.firstMember + members;
  const existing = new Map();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) throw error;
    data.users.forEach((u) => existing.set(u.email, u.id));
    if (data.users.length < 1000) break;
  }
  const users = [];
  for (let i = 0; i < total; i++) {
    const email = EMAIL(i);
    let id = existing.get(email);
    if (!id) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { display_name: `Carga ficticia ${i}` },
      });
      if (error) throw error;
      id = data.user.id;
    }
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("UUID inválido");
    users.push({ i, id, email });
  }
  const ids = users.map((u) => `'${u.id}'::uuid`).join(",");
  const grants = (list, perms) =>
    list
      .flatMap((i) => perms.map((p) => `('${users[i].id}'::uuid,'${p}')`))
      .join(",");
  const memberIdx = users.slice(ROLE.firstMember).map((u) => u.i);
  psql(
    stack,
    `begin;
insert into public.organizations(name,slug,timezone) values('Organización de carga ficticia','${ORG_SLUG}','${TZ}') on conflict(slug) do nothing;
do $$
declare o uuid := (select id from public.organizations where slug='${ORG_SLUG}');
declare t uuid; u uuid; p uuid; n int := 0;
begin
  select id into t from public.teams where org_id=o and name='Equipo de carga';
  if t is null then insert into public.teams(org_id,name) values(o,'Equipo de carga') returning id into t; end if;
  if not exists(select 1 from public.roles where org_id=o and team_id=t) then
    insert into public.roles(org_id,team_id,name) values(o,t,'Puesto de carga');
  end if;
  foreach u in array array[${ids}] loop
    n := n + 1;
    select person_id into p from public.profiles where user_id=u;
    if p is null then
      insert into public.people(org_id,first_name,last_name) values(o,'Persona','Carga '||n) returning id into p;
      insert into public.team_memberships(org_id,team_id,person_id) values(o,t,p) on conflict (team_id,person_id) do nothing;
    end if;
    update public.profiles set org_id=o, person_id=p, approved_at=coalesce(approved_at,now()) where user_id=u;
    insert into public.memberships(org_id,user_id,status) values(o,u,'approved') on conflict(org_id,user_id) do update set status='approved';
  end loop;
end $$;
insert into public.permission_grants(org_id,subject_user_id,permission)
  select o.id, g.u, g.p::public.permission_action from public.organizations o,
  (values ${[
    grants([ROLE.admin], ["administer"]),
    grants(ROLE.operators, ["operate_live", "read_agenda"]),
    grants(ROLE.planners, [
      "plan",
      "publish",
      "read_content",
      "read_people",
      "assign",
      "confirm",
      "read_agenda",
    ]),
    grants(memberIdx, ["read_agenda"]),
  ].join(",")}) g(u,p)
  where o.slug='${ORG_SLUG}'
  on conflict do nothing;
commit;`,
  );
  const org = psql(
    stack,
    `select id from public.organizations where slug='${ORG_SLUG}'`,
  );
  const persons = new Map(
    psql(
      stack,
      `select user_id||' '||person_id from public.profiles where user_id in (${ids})`,
    )
      .split("\n")
      .map((l) => l.split(" ")),
  );
  users.forEach((u) => (u.personId = persons.get(u.id)));
  return { org, users };
}

export const block = (name, minutes = 5) => ({
  clientKey: randomUUID(),
  name,
  blockTypeId: null,
  durationSeconds: minutes * 60,
  visibility: "public",
  notes: "",
  fieldSchema: [],
  customFields: {},
  songIds: [],
  announcementIds: [],
  messageIds: [],
  resourceIds: [],
  responsibles: [],
  subactivities: [],
});

// Each load meeting gets its own Sunday from 10/03/2030 on, so the screens do
// not fill with «Domingo 10 de marzo» (old issue 10, 08/12/2026).
let loadWeek = 0;
export const nextLoadDate = () =>
  new Date(Date.UTC(2030, 2, 10 + 7 * loadWeek++)).toISOString().slice(0, 10);

export const meta = (title, date = "2030-03-10") => ({
  title,
  date,
  startLocalTime: "10:00",
  timezone: TZ,
  meetingTypeId: null,
  seriesId: null,
});

export async function call(client, fn, args) {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data;
}

// Published meeting with one required position and assignment per member.
export async function publishedMeeting(
  stack,
  fx,
  adminClient,
  title,
  blocks,
  memberUsers,
) {
  const date = nextLoadDate();
  let s = await call(adminClient, "create_editor_meeting", {
    p_org: fx.org,
    p_metadata: meta(title, date),
    p_template: null,
  });
  s = await call(adminClient, "publish_editor_snapshot", {
    p_meeting: s.meetingId,
    p_expected_version: s.version,
    p_metadata: meta(title, date),
    p_blocks: Array.from({ length: blocks }, (_, i) =>
      block(`Actividad ${i + 1}`),
    ),
  });
  if (memberUsers.length) {
    const persons = memberUsers
      .map((u, k) => `('${u.personId}'::uuid,${k + 1})`)
      .join(",");
    psql(
      stack,
      `with r as (select r.id role_id, r.team_id from public.roles r join public.organizations o on o.id=r.org_id where o.slug='${ORG_SLUG}' limit 1),
pos as (insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
  select '${fx.org}','${s.meetingId}',r.team_id,r.role_id,'required',x.k from r,(values ${persons}) x(p,k) returning id,quantity_index,team_id,role_id)
insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
  select '${fx.org}','${s.meetingId}',pos.id,x.p,pos.team_id,pos.role_id from pos join (values ${persons}) x(p,k) on x.k=pos.quantity_index;`,
    );
  }
  return s;
}

export function stats(values) {
  if (!values.length) return { n: 0 };
  const s = [...values].sort((a, b) => a - b);
  const at = (p) => s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)];
  return {
    n: s.length,
    p50: Math.round(at(0.5)),
    p95: Math.round(at(0.95)),
    max: Math.round(s[s.length - 1]),
  };
}
