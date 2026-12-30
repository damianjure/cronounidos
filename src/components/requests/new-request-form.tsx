import type { SupabaseClient } from "@supabase/supabase-js";
import { SheetDialog } from "@/components/account-sheet";
import { DraftForm } from "@/components/draft-form";
import { RecipientFields } from "@/components/recipient-fields";
import { meetingOptionLabel } from "@/lib/date-label";
import {
  CLOSED_MEETING_STATUSES,
  MEETING_CHOICES_LIMIT,
} from "@/lib/request-meetings";
import { argentinaDate } from "@/lib/schedule-list";
import {
  blockedText,
  markReach,
  sendableLabel,
  type SendableTeam,
} from "@/lib/team-reach";
import { sendRequest } from "@/app/(interno)/pedidos/actions";

export type RequestSheetData = {
  /** pastor_recipients refuses non-senders; a failed read hides the button too. */
  canSend: boolean;
  meetings: { id: string; title: string; date: string }[];
  teams: SendableTeam[];
  pastors: { user_id: string; name: string }[];
};

/** Everything the «Nuevo pedido» sheet needs; `canSend` false means no button. */
export async function loadRequestSheetData(
  client: SupabaseClient,
  orgId: string,
): Promise<RequestSheetData> {
  // One promise: every `then` on the query itself would run it again.
  const teamRead = Promise.resolve(
    client.from("teams").select("id,name").eq("active", true).order("name"),
  );
  const names = teamRead.then(({ data }) => data ?? []);
  const [meetings, teams, pastors, marked] = await Promise.all([
    client
      .from("meetings")
      .select("id,title,date")
      .is("parent_meeting_id", null)
      .gte("date", argentinaDate())
      .not("status", "in", `(${CLOSED_MEETING_STATUSES.join(",")})`)
      .order("date")
      .limit(MEETING_CHOICES_LIMIT),
    teamRead,
    client.rpc("pastor_recipients", { p_org: orgId }),
    markReach(client, orgId, names, "requests"),
  ]);
  return {
    canSend: !pastors.error && !meetings.error && !teams.error,
    meetings: meetings.data ?? [],
    teams: marked,
    pastors: (pastors.data ?? []) as { user_id: string; name: string }[],
  };
}

/** The «Nuevo pedido» sheet. Opens from the button with target `sheet-nuevo-pedido`. */
export function NewRequestSheet({
  userId,
  data,
}: {
  userId: string;
  data: Pick<RequestSheetData, "meetings" | "teams" | "pastors">;
}) {
  return (
    <SheetDialog id="nuevo-pedido" title="Nuevo pedido">
      <DraftForm
        action={sendRequest}
        userId={userId}
        name="pedidos"
        className="stack"
      >
        <label className="field">
          Reunión
          <select name="meetingId" required>
            {data.meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {meetingOptionLabel(m.date, m.title)}
              </option>
            ))}
          </select>
        </label>
        <RecipientFields
          name="to"
          label="Para"
          className="field"
          placeholder="Elegí un equipo"
          submit="Enviar pedido"
          options={[
            ...data.teams.map((t) => ({
              value: `team:${t.id}`,
              label: sendableLabel(t),
              blocked: blockedText(t, "el pedido"),
            })),
            ...data.pastors.map((p) => ({
              value: `user:${p.user_id}`,
              label: `Pastor · ${p.name}`,
            })),
          ]}
        >
          <label className="field">
            Pedido
            <textarea name="body" required rows={3} maxLength={1000} />
          </label>
        </RecipientFields>
        <p className="muted">La primera respuesta lo cierra.</p>
      </DraftForm>
    </SheetDialog>
  );
}
