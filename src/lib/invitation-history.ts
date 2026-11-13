import { z } from "zod";
import { levelLabel } from "@/lib/invitation-offers";

// V2 E16 T6: the invitation history (`invitation_history`). Administración
// reads every invitation; whoever invited reads their own. The database decides.
export const historyRows = z.array(
  z.object({
    request_id: z.uuid(),
    offer_id: z.uuid().nullable(),
    person: z.string().nullable(),
    invited_by: z.string().nullable(),
    created_by: z.uuid().nullable(),
    request_status: z.string(),
    special_role: z.string().nullable(),
    team: z.string().nullable(),
    level: z.enum(["responsible", "collaborator"]).nullable(),
    offer_status: z
      .enum(["pending", "accepted", "rejected", "cancelled", "expired"])
      .nullable(),
    invited_at: z.string().nullable(),
    activated_at: z.string().nullable(),
    responded_at: z.string().nullable(),
    expires_at: z.string().nullable(),
  }),
);
export type HistoryRow = z.infer<typeof historyRows>[number];

const labels = {
  pending: "Pendiente",
  accepted: "Aceptada",
  rejected: "No aceptada",
  cancelled: "Cancelada",
  expired: "Vencida",
} as const;
export const offerStatusLabel = (s: keyof typeof labels) => labels[s];

export type HistoryGroup = {
  requestId: string;
  person: string;
  invitedBy: string;
  invitedAt: string | null;
  activatedAt: string | null;
  direct: string | null;
  access: {
    team: string;
    level: string;
    status: string;
    respondedAt: string | null;
  }[];
};

export function groupHistory(rows: HistoryRow[]): HistoryGroup[] {
  const groups = new Map<string, HistoryGroup>();
  for (const r of rows) {
    let g = groups.get(r.request_id);
    if (!g) {
      g = {
        requestId: r.request_id,
        person: r.person ?? "Sin nombre",
        invitedBy: r.invited_by ?? "Administración",
        invitedAt: r.invited_at,
        activatedAt: r.activated_at,
        direct:
          r.special_role === "admin"
            ? "Administración"
            : r.special_role === "consulta"
              ? "Pastor"
              : null,
        access: [],
      };
      groups.set(r.request_id, g);
    }
    if (r.team && r.level && r.offer_status)
      g.access.push({
        team: r.team,
        level: levelLabel(r.level),
        status: offerStatusLabel(r.offer_status),
        respondedAt: r.responded_at,
      });
  }
  return [...groups.values()];
}
