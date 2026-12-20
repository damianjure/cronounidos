import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import { noteDetail, noteErrorText } from "@/lib/team-notes";
import { changeNoteState, deleteNote, replyNote } from "../actions";
import { markNoteNoticesRead } from "@/components/requests/mark-notices-read";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

export const metadata = { title: "Nota entre equipos" };

export default async function NotePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  // Opening marks it as read; the database refuses anyone who may not read it.
  const { data, error } = await a.client.rpc("open_team_note", { p_note: id });
  const note = noteDetail.safeParse(data);
  if (error || !note.success) notFound();
  const n = note.data;
  // The bell stops counting the notice of a note that was just opened.
  await markNoteNoticesRead(a.client, n.id);
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="muted">
            <Link
              className="back-link"
              href={`/bandeja?tab=${n.mine ? "enviado" : "leer"}`}
            >
              ‹ Bandeja
            </Link>
          </p>
          <h1>Nota para {n.teams.join(", ")}</h1>
          <p className="muted">
            {n.mine ? "Escribiste vos" : n.author}
            {n.meetingTitle ? ` · ${n.meetingTitle}` : ""}
            {n.mentions.length
              ? ` · Solo la leen ${n.mine ? "vos y " : ""}${n.mentions.join(", ")}`
              : ""}
          </p>
        </div>
      </div>
      {query.ok && (
        <p className="notice" role="status">
          Listo.
        </p>
      )}
      {query.error && (
        <p className="notice" role="alert">
          {noteErrorText[query.error] ?? noteErrorText.datos}
        </p>
      )}
      <section className="panel">
        <p style={{ whiteSpace: "pre-wrap" }}>{n.body}</p>
      </section>
      {n.replies.length > 0 && (
        <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
          {n.replies.map((r) => (
            <li className="panel" key={r.id}>
              <p className="muted">{r.mine ? "Vos" : r.author}</p>
              <p style={{ whiteSpace: "pre-wrap" }}>{r.body}</p>
            </li>
          ))}
        </ul>
      )}
      <form action={replyNote} className="panel stack">
        <UnsavedFields
          title="¿Salir sin enviar la respuesta?"
          description="Lo que escribiste se pierde si salís ahora."
          confirmLabel="Salir sin enviar"
        />
        <input type="hidden" name="noteId" value={n.id} />
        <label className="field">
          Respuesta (hasta 500 caracteres, no se edita)
          <textarea name="body" required rows={3} maxLength={500} />
        </label>
        <SubmitButton>Responder</SubmitButton>
      </form>
      <div className="editor-toolbar">
        <form action={changeNoteState}>
          <input type="hidden" name="noteId" value={n.id} />
          <input
            type="hidden"
            name="change"
            value={n.archived ? "unarchive" : "archive"}
          />
          <SubmitButton variant="outline">
            {n.archived ? "Sacar de archivadas" : "Archivar"}
          </SubmitButton>
        </form>
        <form action={changeNoteState}>
          <input type="hidden" name="noteId" value={n.id} />
          <input type="hidden" name="change" value="unread" />
          <SubmitButton variant="outline">Marcar sin leer</SubmitButton>
        </form>
        {n.mine && (
          <ConfirmForm
            action={deleteNote}
            confirm={{
              title: "¿Eliminar esta nota y sus respuestas?",
              description:
                "Se borra para todos los equipos que la ven. No se puede deshacer.",
              confirmLabel: "Eliminar nota",
            }}
          >
            <input type="hidden" name="noteId" value={n.id} />
            <SubmitButton variant="outline">
              Eliminar nota y respuestas
            </SubmitButton>
          </ConfirmForm>
        )}
      </div>
    </>
  );
}
