import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { dateLabel } from "@/lib/date-label";
import { snapshotSchema } from "@/lib/editor/model";
import {
  INVITATION_LABEL,
  isForbidden,
  knownRehearsalMessage,
  privacyLine,
  programTimes,
  statusLabel,
} from "@/lib/rehearsal";
import { SubmitButton } from "@/components/submit-button";
import { DateTile } from "@/components/date-tile";
import { StatusPill } from "@/components/status-pill";
import { Lock } from "lucide-react";
import {
  addBlock,
  cancelInvitation,
  withdrawTeam,
  inviteTeam,
  publishRehearsal,
  removeBlock,
} from "../actions";
export const metadata = { title: "Ensayo" };
const invitations = z.array(
  z.object({
    invitation_id: z.uuid(),
    team_id: z.uuid(),
    team_name: z.string(),
    status: z.string(),
    responded_by_name: z.string().nullable(),
  }),
);

export default async function Rehearsal({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const meeting = await access.client
    .from("meetings")
    .select("id,title,date,start_local_time,status,owner_team_id")
    .eq("id", id)
    .not("owner_team_id", "is", null)
    .maybeSingle();
  if (meeting.error) throw new Error("No se pudo consultar el ensayo.");
  if (!meeting.data) notFound();
  const m = meeting.data as {
    id: string;
    title: string;
    date: string;
    start_local_time: string;
    status: string;
    owner_team_id: string;
  };
  const [owner, teams, snapshot, inv] = await Promise.all([
    access.client
      .from("teams")
      .select("name")
      .eq("id", m.owner_team_id)
      .maybeSingle(),
    access.client
      .from("teams")
      .select("id,name")
      .eq("active", true)
      .order("name"),
    access.client.rpc("get_rehearsal_snapshot", { p_meeting: id }),
    access.client.rpc("rehearsal_invitations_for", { p_meeting: id }),
  ]);
  // CONF-4: only the server's "Forbidden" means "can't manage"; any other
  // failure must not silently show the read-only view.
  if (snapshot.error && !isForbidden(snapshot.error.message))
    throw new Error("No se pudo consultar el ensayo.");
  if (inv.error && !isForbidden(inv.error.message))
    throw new Error("No se pudieron consultar las invitaciones.");
  const manager = !snapshot.error;
  const snap = manager ? snapshotSchema.safeParse(snapshot.data) : null;
  const list = invitations.safeParse(inv.data ?? []);
  const rows = list.success ? list.data : [];
  const invited = new Set(
    rows
      .filter((r) => r.status === "pending" || r.status === "accepted")
      .map((r) => r.team_id),
  );
  const blocks = snap?.success ? snap.data.blocks : [];
  const times = programTimes(
    m.start_local_time,
    blocks.map((b) => b.durationSeconds),
  );
  const closed = m.status === "finished" || m.status === "cancelled";
  const okMessage = knownRehearsalMessage(query.ok);
  const errorMessage = knownRehearsalMessage(query.error);
  return (
    <>
      <Link className="back-link" href="/ensayos">
        Ensayos
      </Link>
      {query.ok && (query.ok === "creado" || okMessage) ? (
        <p className="notice" role="status">
          {query.ok === "creado" ? "Ensayo creado." : okMessage}
        </p>
      ) : null}
      {query.error ? (
        <p className="notice error" role="alert">
          {errorMessage ?? "No se pudo completar la acción."}
        </p>
      ) : null}
      <div className="page-heading">
        <div className="home-card-head">
          <DateTile date={m.date} />
          <div>
            <h1>{m.title}</h1>
            <p className="muted">
              {dateLabel(m.date)} · {m.start_local_time.slice(0, 5)} ·{" "}
              {statusLabel(m.status)}
            </p>
          </div>
        </div>
        <p className="rehearsal-private">
          <Lock size={16} aria-hidden="true" />
          {privacyLine(owner.data?.name ?? "su equipo")}
        </p>
      </div>
      {rows.length > 0 || manager ? (
        <section className="panel" aria-labelledby="inv-title">
          <h2 id="inv-title">Equipos invitados</h2>
          {rows.length === 0 ? (
            <p className="muted">Todavía no invitaste a otro equipo.</p>
          ) : (
            <ul className="member-list">
              {rows.map((r) => (
                <li key={r.invitation_id}>
                  <strong>{r.team_name}</strong>{" "}
                  <StatusPill
                    tone={
                      r.status === "accepted"
                        ? "ok"
                        : r.status === "pending"
                          ? "warn"
                          : "neutral"
                    }
                    icon={
                      r.status === "accepted"
                        ? "check"
                        : r.status === "pending"
                          ? "clock"
                          : "alert"
                    }
                  >
                    {INVITATION_LABEL[r.status] ?? r.status}
                  </StatusPill>
                  {r.status === "accepted" && r.responded_by_name
                    ? ` (${r.responded_by_name})`
                    : ""}
                  {manager && r.status === "pending" ? (
                    <form action={cancelInvitation} className="inline-form">
                      <input type="hidden" name="meeting" value={id} />
                      <input
                        type="hidden"
                        name="invitation"
                        value={r.invitation_id}
                      />
                      <SubmitButton variant="outline">
                        Cancelar invitación
                      </SubmitButton>
                    </form>
                  ) : null}
                  {manager && !closed && r.status === "accepted" ? (
                    <details className="fold-form">
                      <summary>Retirar equipo</summary>
                      <form action={withdrawTeam} className="auth-form">
                        <input type="hidden" name="meeting" value={id} />
                        <input
                          type="hidden"
                          name="invitation"
                          value={r.invitation_id}
                        />
                        <p>
                          {r.team_name} deja de ver el ensayo, sus asignaciones
                          y tareas de este ensayo dejan de contar, y se avisa a
                          su Responsable y a las personas asignadas. Queda
                          registrado quién lo retiró y cuándo; para volver a
                          sumarlo hay que invitarlo y que acepte de nuevo.
                        </p>
                        <label>
                          <input
                            type="checkbox"
                            name="confirm"
                            value="yes"
                            required
                          />{" "}
                          Entiendo y quiero retirar al equipo
                        </label>
                        <SubmitButton variant="danger">
                          Retirar equipo
                        </SubmitButton>
                      </form>
                    </details>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {manager && !closed ? (
            <form action={inviteTeam} className="inline-form">
              <input type="hidden" name="meeting" value={id} />
              <label>
                Invitar otro equipo
                <select name="team" required defaultValue="">
                  <option value="" disabled>
                    Elegí un equipo
                  </option>
                  {(teams.data ?? [])
                    .filter(
                      (t: { id: string }) =>
                        t.id !== m.owner_team_id && !invited.has(t.id),
                    )
                    .map((t: { id: string; name: string }) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </label>
              <SubmitButton>Invitar</SubmitButton>
            </form>
          ) : null}
        </section>
      ) : null}
      {manager ? (
        <section className="panel" aria-labelledby="prog-title">
          <h2 id="prog-title">Programa del ensayo</h2>
          {blocks.length === 0 ? (
            <p className="muted">Todavía no hay actividades.</p>
          ) : (
            <ol className="member-list">
              {blocks.map((b, i) => (
                <li key={b.id ?? b.clientKey}>
                  <span className="num">{times.starts[i]}</span> {b.name} ·{" "}
                  {Math.round(b.durationSeconds / 60)} min
                  {!closed ? (
                    <form action={removeBlock} className="inline-form">
                      <input type="hidden" name="meeting" value={id} />
                      <input
                        type="hidden"
                        name="key"
                        value={b.id ?? b.clientKey}
                      />
                      <SubmitButton>Quitar</SubmitButton>
                    </form>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
          {blocks.length > 0 ? (
            <p className="muted">Termina a las {times.end}.</p>
          ) : null}
          {!closed ? (
            <>
              <form action={addBlock} className="inline-form">
                <input type="hidden" name="meeting" value={id} />
                <label>
                  Actividad
                  <input name="name" required maxLength={120} />
                </label>
                <label>
                  Minutos
                  <input
                    name="minutes"
                    type="number"
                    min={1}
                    max={600}
                    defaultValue={30}
                    required
                  />
                </label>
                <SubmitButton>Agregar</SubmitButton>
              </form>
              <form action={publishRehearsal}>
                <input type="hidden" name="meeting" value={id} />
                <SubmitButton>
                  {m.status === "draft"
                    ? "Publicar ensayo"
                    : "Publicar cambios"}
                </SubmitButton>
              </form>
            </>
          ) : null}
        </section>
      ) : (
        <section className="panel">
          <Link
            className="button button-outline"
            href={`/cronograma/${id}/ver`}
          >
            Ver el programa
          </Link>
        </section>
      )}
    </>
  );
}
