import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { argentinaDate } from "@/lib/schedule-list";

/** An account without access that asked Admin to look at it again. */
export type AccountReview = {
  userId: string;
  personId: string | null;
  name: string;
  email: string | null;
  /** When Admin refused it; null when it had access and was suspended. */
  rejectedAt: string | null;
};

/**
 * What `request_account_review` (SQL) writes as `person` when the account has
 * no name. Notices from before 20270218140800 say «Una cuenta suspendida», so
 * it is compared as a prefix. Change it here and in that function together.
 */
export const UNNAMED_ACCOUNT = "Una cuenta";

type Profile = {
  display_name: string | null;
  email: string | null;
  person_id: string | null;
} | null;

const asks = z.array(
  z.object({
    payload_json: z.object({
      requested_by: z.uuid(),
      person: z.string().nullish(),
    }),
  }),
);

/**
 * Requests still waiting: the viewer's own notices nobody answered. RLS gives
 * them only to who can approve accounts. The email is read from the account
 * each time, never from the notice.
 */
export async function loadAccountReviews(
  client: SupabaseClient,
  orgId: string,
  userId: string,
): Promise<AccountReview[]> {
  const notices = await client
    .from("assignment_notifications")
    .select("payload_json")
    .eq("org_id", orgId)
    .eq("user_id", userId)
    .eq("kind", "account_review_requested")
    .is("payload_json->>resolved", null)
    .order("created_at", { ascending: false });
  const parsed = asks.safeParse(notices.data);
  if (notices.error || !parsed.success) throw new Error("account reviews");
  // One row per account, its newest request.
  const names = new Map<string, string | null | undefined>();
  for (const { payload_json: p } of parsed.data)
    if (!names.has(p.requested_by)) names.set(p.requested_by, p.person);
  if (names.size === 0) return [];
  const accounts = await client
    .from("memberships")
    .select("user_id,rejected_at,profiles(display_name,email,person_id)")
    .eq("org_id", orgId)
    .eq("status", "suspended")
    .in("user_id", [...names.keys()]);
  if (accounts.error) throw new Error("account reviews");
  const byUser = new Map(
    (accounts.data ?? []).map((row) => [row.user_id as string, row]),
  );
  return [...names].flatMap(([id, asked]) => {
    const row = byUser.get(id);
    if (!row) return [];
    const profile = (
      Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
    ) as Profile;
    const named = asked && !asked.startsWith(UNNAMED_ACCOUNT) ? asked : null;
    return [
      {
        userId: id,
        personId: profile?.person_id ?? null,
        name: named ?? (profile?.display_name || UNNAMED_ACCOUNT),
        email: profile?.email ?? null,
        rejectedAt: (row.rejected_at as string | null) ?? null,
      },
    ];
  });
}

/** «No aprobada el 29/12», with the year only when it is not the current one. */
export function rejectedLabel(rejectedAt: string, now = new Date()) {
  const [year, month, day] = argentinaDate(new Date(rejectedAt)).split("-");
  const current = argentinaDate(now).slice(0, 4);
  return `No aprobada el ${day}/${month}${year === current ? "" : `/${year}`}`;
}
