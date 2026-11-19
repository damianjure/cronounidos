import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { createRehearsal } from "../actions";
export const metadata = { title: "Nuevo ensayo" };
const ERRORS: Record<string, string> = {
  datos: "Revisá el nombre, la fecha y la hora.",
  permiso: "Solo el Responsable de un equipo crea sus ensayos.",
  guardar: "No se pudo crear el ensayo. Intentá de nuevo.",
};

export default async function NewRehearsal({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const mine = await access.client
    .from("area_roles")
    .select("team_id,teams(name)")
    .eq("user_id", access.user.id)
    .eq("level", "responsible");
  const teams = (
    (mine.data ?? []) as unknown as {
      team_id: string;
      teams: { name: string } | { name: string }[] | null;
    }[]
  ).map((r) => ({
    id: r.team_id,
    name:
      (Array.isArray(r.teams) ? r.teams[0]?.name : r.teams?.name) ?? "Equipo",
  }));
  if (teams.length === 0) notFound();
  return (
    <>
      <Link className="back-link" href="/ensayos">
        Ensayos
      </Link>
      <div className="page-heading">
        <h1>Nuevo ensayo</h1>
      </div>
      {error && ERRORS[error] ? (
        <p className="notice error" role="alert">
          {ERRORS[error]}
        </p>
      ) : null}
      <form action={createRehearsal} className="panel stack">
        <p className="muted">
          Es privado: lo ve tu equipo y los equipos que acepten tu invitación.
        </p>
        <label className="field">
          Equipo
          <select name="team" defaultValue={teams[0].id}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Nombre
          <input name="title" required maxLength={120} defaultValue="Ensayo" />
        </label>
        <label className="field">
          Fecha
          <input
            name="date"
            type="date"
            required
            aria-describedby="rehearsal-date-hint"
          />
          <span id="rehearsal-date-hint" className="muted">
            Formato día/mes/año. Tocá el campo para elegirlo en el calendario.
          </span>
        </label>
        <label className="field">
          Hora de inicio
          <input name="time" type="time" required defaultValue="20:00" />
        </label>
        <SubmitButton>Crear ensayo</SubmitButton>
      </form>
    </>
  );
}
