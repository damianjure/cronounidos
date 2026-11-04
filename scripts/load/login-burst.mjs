// Login burst from ONE IP, as a congregation on shared Wi-Fi would produce.
// Uses GoTrue's real password sign-in. With USERS=100 it exhausts the local
// Postgres connections for a moment; run it last.
//
//   USERS=40 node scripts/load/login-burst.mjs
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { ROLE, ensureFixture, localStack, stats } from "./lib.mjs";

const N = Number(process.env.USERS ?? 40);
const stack = localStack();
const fx = await ensureFixture(stack, N);
const admin = createClient(stack.url, stack.service, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const password = randomBytes(18).toString("base64url");
const users = fx.users.slice(ROLE.firstMember, ROLE.firstMember + N);
for (const u of users) {
  const { error } = await admin.auth.admin.updateUserById(u.id, { password });
  if (error) throw error;
}
const results = await Promise.all(
  users.map(async (u) => {
    const client = createClient(stack.url, stack.publishable, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const t0 = performance.now();
    const { error } = await client.auth.signInWithPassword({
      email: u.email,
      password,
    });
    return {
      ms: performance.now() - t0,
      error: error ? `${error.status} ${error.code ?? error.message}` : null,
    };
  }),
);
const outcomes = results.reduce((acc, r) => {
  const k = r.error ?? "ok";
  acc[k] = (acc[k] ?? 0) + 1;
  return acc;
}, {});
console.log(
  JSON.stringify(
    {
      users: N,
      outcomes,
      okMs: stats(results.filter((r) => !r.error).map((r) => r.ms)),
    },
    null,
    2,
  ),
);
