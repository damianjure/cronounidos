import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { noteErrorText, noteList } from "@/lib/team-notes";
import { EntreEquiposHeader } from "@/components/entre-equipos-tabs";
import {
  agoLabel,
  loadTabs,
  noteFolder,
  notesIn,
  type NoteFolder,
} from "@/lib/entre-equipos";
import { OpenSheetButton } from "@/components/account-sheet";
import { changeNoteState } from "./actions";
import {
  loadNoteSheetData,
  NewNoteSheet,
} from "@/components/notes/new-note-form";

export const metadata = { title: "Notas · Entre equipos" };

const FOLDERS: [NoteFolder, string][] = [
  ["bandeja", "Bandeja"],
  ["enviadas", "Enviadas"],
  ["archivadas", "Archivadas"],
];

export default async function Notes({
  searchParams,
}: {
  searchParams: Promise<{
    ok?: string;
    error?: string;
    archivadas?: string;
    ver?: string;
  }>;
}) {
  const query = await searchParams;
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const [list, form] = await Promise.all([
    a.client.rpc("list_team_notes", { p_org: a.orgId }),
    loadNoteSheetData(a.client, a.orgId),
  ]);
  const notes = noteList.safeParse(list.data);
  if (list.error || !notes.success)
    throw new Error("No se pudieron cargar las notas.");
  const canSend = form.canSend;
  const folder = noteFolder(query);
  const visible = notesIn(notes.data, folder);
  const tabs = await loadTabs(a.client, a.orgId, a.user.id, "notas", {
    notes: notes.data,
  });
  return (
    <>
      <EntreEquiposHeader
        current="notas"
        state={tabs}
        action={
          canSend ? (
            <OpenSheetButton
              target="sheet-nueva-nota"
              className="button button-primary"
            >
              + Nota
            </OpenSheetButton>
          ) : undefined
        }
      />
      {query.ok && (
        <p className="notice" role="status">
          {query.ok === "eliminada" ? "Nota eliminada." : "Listo."}
        </p>
      )}
      {query.error && (
        <p className="notice" role="alert">
          {noteErrorText[query.error] ?? noteErrorText.datos}
        </p>
      )}
      <nav className="folder-pills" aria-label="Carpeta de notas">
        {FOLDERS.map(([key, label]) => (
          <Link
            key={key}
            href={key === "bandeja" ? "/notas" : `/notas?ver=${key}`}
            aria-current={folder === key ? "page" : undefined}
          >
            {label}
            {key === "archivadas" && notesIn(notes.data, key).length
              ? ` ${notesIn(notes.data, key).length}`
              : ""}
          </Link>
        ))}
      </nav>
      <ul className="note-cards">
        {visible.map((n) => {
          const ago = agoLabel(n.createdAt);
          return (
            <li key={n.id}>
              <Link
                href={`/notas/${n.id}`}
                className="note-card"
                data-unread={n.unread || undefined}
              >
                <span className="note-card-head">
                  <span>Para {n.teams.join(" · ")}</span>
                  {ago && <span>{ago}</span>}
                </span>
                <strong className="note-card-body">
                  {n.unread && <span className="sr-only">Sin leer: </span>}
                  {n.body.length > 140 ? `${n.body.slice(0, 140)}…` : n.body}
                </strong>
                <span className="note-card-foot">
                  {n.mine ? "Vos" : n.author}
                  {n.meetingTitle ? ` · ${n.meetingTitle}` : ""}
                  {n.withMentions ? " · Con menciones" : ""}
                  {n.replyCount
                    ? ` · ${n.replyCount} ${n.replyCount === 1 ? "respuesta" : "respuestas"}`
                    : ""}
                </span>
              </Link>
              {folder === "archivadas" && (
                <form action={changeNoteState}>
                  <input type="hidden" name="noteId" value={n.id} />
                  <input type="hidden" name="change" value="unarchive" />
                  <input type="hidden" name="volver" value="archivadas" />
                  <SubmitButton variant="outline">
                    Sacar de archivadas
                  </SubmitButton>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      {!visible.length && <EmptyState title="Nada por ahora" />}
      {canSend && <NewNoteSheet userId={a.user.id} data={form} />}
    </>
  );
}
