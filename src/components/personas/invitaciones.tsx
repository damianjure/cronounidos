import type { ReactNode } from "react";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DirectoryRequestControls,
  InvitationActions,
} from "@/components/directory/access-forms";
import { InvitationHistory } from "@/components/invitation-history";
import { historyRows } from "@/lib/invitation-history";
import {
  DELIVERY_NOTE,
  emailInvitationState,
  offerStatusesById,
  stateLabel,
} from "@/lib/invitations";
import { readAll } from "@/lib/read-all";

const roleNames: Record<string, string> = {
  member: "Integrante",
  leader: "Responsable de equipo",
  editor: "Editor (solicitud antigua: elegí el acceso nuevo)",
  planner: "Coordinador de reunión (solicitud antigua: elegí el acceso nuevo)",
  admin: "Admin",
  consulta: "Pastor",
};
const levelNames: Record<string, string> = {
  responsible: "Responsable",
  collaborator: "Integrante",
};
const dayLabel = (iso: string) =>
  iso.slice(0, 10).split("-").reverse().join("/");

// «Invitaciones»: the second door in. Each invitation keeps the states it has
// today («Invitación enviada», «Esperando que active su cuenta», «Acceso
// aprobado»); «Invitar a alguien» is the person panel and exists only for Admin.
export async function Invitaciones({
  client,
  orgId,
  invite,
}: {
  client: SupabaseClient;
  orgId: string;
  invite: ReactNode;
}) {
  const [requestsResult, extrasResult, teamsResult, historyResult] =
    await Promise.all([
      readAll(
        () =>
          client
            .from("directory_access_requests")
            .select(
              "id,person_id,email,requested_role,special_role,area_levels,team_id,status,user_id,people(first_name,last_name)",
            )
            .eq("org_id", orgId)
            .order("id"),
        ["id"],
      ),
      // Expiry and how each invitation was decided. Decoration: a failed read
      // just hides these lines.
      readAll(
        () =>
          client
            .from("directory_access_requests")
            .select("id,approved_via,approved_at,expires_at")
            .eq("org_id", orgId),
        ["id"],
      ),
      client.from("teams").select("id,name").eq("org_id", orgId),
      readAll(
        () => client.rpc("invitation_history", { p_org: orgId }),
        ["request_id", "offer_id"],
      ),
    ]);
  if (requestsResult.error)
    throw new Error(
      "No se pudieron consultar las solicitudes de acceso del directorio.",
    );
  if (teamsResult.error)
    throw new Error("No se pudieron consultar los equipos.");
  const requests = requestsResult.data ?? [];
  const teams = teamsResult.data ?? [];
  const extras = new Map(
    (extrasResult.error ? [] : (extrasResult.data ?? [])).map((r) => [
      r.id as string,
      r as {
        approved_via: string | null;
        approved_at: string | null;
        expires_at: string | null;
      },
    ]),
  );
  const history = historyRows.safeParse(historyResult.data ?? []);
  // F1-18: what each team offer of an invitation became (decides «Rechazada»).
  const offerStatuses = offerStatusesById(
    (history.success ? history.data : []).map((h) => ({
      id: h.request_id,
      status: h.offer_status,
    })),
  );
  const teamName = (teamId: string | null) =>
    teams.find((t) => t.id === teamId)?.name ?? "Equipo";
  return (
    <>
      <section className="panel" aria-label="Invitaciones">
        <div className="section-title section-title-split">
          <h2>Enviadas</h2>
          <div className="directory-add">{invite}</div>
        </div>
        <p className="muted">
          Quien recibe una invitación entra directo; sin invitación, la cuenta
          queda por aprobar.
        </p>
        {invite && (
          <Link className="button button-outline" href="/personas/invitar">
            Invitar a varios
          </Link>
        )}
        <ul className="member-list">
          {requests.map((request) => {
            const person = Array.isArray(request.people)
              ? request.people[0]
              : request.people;
            const access = request.requested_role
              ? `${roleNames[request.requested_role] ?? request.requested_role}${request.team_id ? ` · ${teamName(request.team_id)}` : ""}`
              : [
                  ...(request.special_role
                    ? [roleNames[request.special_role]]
                    : []),
                  ...(
                    (request.area_levels as {
                      team: string;
                      level: string;
                    }[]) ?? []
                  ).map(
                    (l) =>
                      `${teamName(l.team)}: ${levelNames[l.level] ?? l.level}`,
                  ),
                ].join(" · ") || "Integrante";
            const summary = `${person?.first_name ?? "Persona"} ${person?.last_name ?? ""} · ${access}`;
            const extra = extras.get(request.id);
            return (
              <li key={request.id}>
                <h3>{summary}</h3>
                <p className="muted">
                  {request.status === "pending" ||
                  request.status === "approved" ||
                  request.status === "cancelled"
                    ? stateLabel[
                        emailInvitationState(
                          {
                            status: request.status,
                            expires_at: extra?.expires_at ?? null,
                          },
                          undefined,
                          offerStatuses.get(request.id),
                        )
                      ]
                    : (
                        {
                          draft: "Sin invitación",
                          sending: "Envío en curso",
                          needs_review: "Requiere revisión",
                        } as Record<string, string>
                      )[request.status]}
                  {" · "}
                  {DELIVERY_NOTE}
                </p>
                {request.status === "approved" &&
                  extra?.approved_via === "invitation" && (
                    <p className="muted">
                      Entró con la invitación
                      {extra.approved_at
                        ? ` el ${dayLabel(extra.approved_at)}`
                        : ""}
                      : se aplicó el rol que elegiste, sin un segundo paso.
                    </p>
                  )}
                {request.status === "pending" && extra?.expires_at && (
                  <p className="muted">
                    Vence el {dayLabel(extra.expires_at)}.
                  </p>
                )}
                {request.status === "pending" && (
                  <InvitationActions id={request.id} />
                )}
                <DirectoryRequestControls
                  key={`${request.id}:${request.status}`}
                  id={request.id}
                  email={request.email}
                  status={request.status}
                  userKnown={Boolean(request.user_id)}
                  summary={summary}
                />
              </li>
            );
          })}
        </ul>
        {!requests.length && (
          <p className="muted">No hay invitaciones enviadas.</p>
        )}
      </section>
      <div className="invitation-history-group">
        <InvitationHistory rows={history.success ? history.data : []} />
      </div>
    </>
  );
}
