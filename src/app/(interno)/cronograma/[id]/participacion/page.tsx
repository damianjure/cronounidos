import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { setParticipation } from "./actions";

export const metadata = { title: "Participación" };
const errors: Record<string, string> = {
  datos: "Elegí un estado válido y una nota de hasta 200 caracteres.",
  permiso:
    "Solo el Responsable del equipo o Administración registra la participación.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
};
const label = {
  worked: "Trabajó",
  partial: "Participación parcial",
  not_worked: "No trabajó",
  unconfirmed: "Sin confirmar",
} as const;
const people = z.array(
  z.object({
    personId: z.uuid(),
    name: z.string(),
    state: z.enum(["worked", "partial", "not_worked"]).nullable(),
    effective: z.enum(["worked", "partial", "not_worked", "unconfirmed"]),
    note: z.string().nullable(),
    setBy: z.string().nullable(),
    setAt: z.string().nullable(),
  }),
);

export default async function Participation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const query = await searchParams;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const teams = await access.client
    .from("teams")
    .select("id,name")
    .eq("org_id", access.orgId)
    .order("name");
  // Cada equipo que la persona puede registrar responde; en los demás la base dice «Forbidden».
  // CRONO-9: one request per team, all at once (Promise.all keeps the order).
  const read = await Promise.all(
    (teams.data ?? []).map(async (t) => ({
      team: t,
      result: await access.client.rpc("list_participation", {
        p_meeting: id,
        p_team: t.id,
      }),
    })),
  );
  const sections: { id: string; name: string; rows: z.infer<typeof people> }[] =
    [];
  for (const { team: t, result: r } of read) {
    const parsed = people.safeParse(r.data);
    if (!r.error && parsed.success && parsed.data.length)
      sections.push({ id: t.id, name: t.name, rows: parsed.data });
  }
  return (
    <>
      <Link className="back-link" href={`/cronograma/${id}/ver`}>
        <ChevronLeft size={18} aria-hidden="true" />
        Volver al cronograma
      </Link>
      <h1>Participación</h1>
      <p className="muted">
        Quien trabajó parte de la reunión también recibe la solicitud de
        feedback. Si alguien estaba confirmado y no se corrige, cuenta como
        participante. Podés corregirlo incluso después del cierre.
      </p>
      {query.ok && (
        <p className="notice" role="status">
          Participación guardada.
        </p>
      )}
      {query.error && (
        <p className="notice error" role="alert">
          {errors[query.error] ?? errors.guardar}
        </p>
      )}
      {sections.length === 0 && (
        <p className="notice">
          No hay equipos para registrar: lo hace el Responsable del equipo o
          Administración.
        </p>
      )}
      {sections.map((s) => (
        <section
          className="panel stack"
          key={s.id}
          aria-labelledby={`t-${s.id}`}
        >
          <h2 id={`t-${s.id}`}>{s.name}</h2>
          {s.rows.map((p) => (
            <form
              action={setParticipation}
              className="editor-toolbar"
              key={p.personId}
            >
              <input type="hidden" name="meetingId" value={id} />
              <input type="hidden" name="teamId" value={s.id} />
              <input type="hidden" name="personId" value={p.personId} />
              <span>
                <strong>{p.name}</strong> · {label[p.effective]}
                {p.state && p.setBy ? ` (corregido por ${p.setBy})` : ""}
              </span>
              <label className="field">
                Estado
                <select
                  name="state"
                  defaultValue={
                    p.state ??
                    (p.effective === "unconfirmed" ? "worked" : p.effective)
                  }
                >
                  <option value="worked">Trabajó</option>
                  <option value="partial">Participación parcial</option>
                  <option value="not_worked">No trabajó</option>
                </select>
              </label>
              <label className="field">
                Nota (opcional)
                <input
                  name="note"
                  maxLength={200}
                  defaultValue={p.note ?? ""}
                />
              </label>
              <SubmitButton variant="outline">Guardar</SubmitButton>
            </form>
          ))}
        </section>
      ))}
    </>
  );
}
