import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { externalService } from "@/lib/media-links";
import { errorText } from "@/lib/music/errors";
import {
  blockLinks,
  materialCapabilities,
  materialView,
} from "@/lib/music/repertoire";
import { addLink, addNote, markPrepared } from "./actions";

const okText: Record<string, string> = {
  preparado: "Bloque marcado como preparado.",
  nota: "Canción y letra cargadas. El bloque vuelve a «Nuevo» hasta que Multimedia lo revise.",
  enlace: "Enlace agregado.",
};

export const metadata = { title: "Material" };

export default async function Material({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const query = await searchParams;
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const found = await a.client.rpc("get_material", { p_meeting: id });
  const view = materialView.safeParse(found.data);
  if (found.error || !view.success)
    return (
      <>
        <h1>Material</h1>
        <p className="notice">
          El material de Multimedia lo ven Multimedia, Producción y Admin.
        </p>
      </>
    );
  const links = blockLinks.safeParse(
    (await a.client.rpc("list_block_links", { p_meeting: id })).data,
  );
  const linkRows = links.success ? links.data : [];
  // Without the answer, show nothing writable: the actions re-check anyway.
  const capsParsed = materialCapabilities.safeParse(
    (await a.client.rpc("material_capabilities", { p_meeting: id })).data,
  );
  const caps = capsParsed.success
    ? capsParsed.data
    : { canMark: false, canLink: false, canNoteAll: false, noteBlocks: [] };
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Material de Multimedia</h1>
          <p className="muted">
            Lo recibido por bloque. «En preparación» hasta que lo marques como
            preparado; si algo cambia, vuelve a «Nuevo» y te avisamos.
          </p>
        </div>
        <Link href="/repertorio">Volver</Link>
      </div>
      {query.ok && okText[query.ok] && (
        <p className="notice" role="status">
          {okText[query.ok]}
        </p>
      )}
      {query.error && (
        <p className="notice" role="alert">
          {errorText[query.error] ?? errorText.datos}
        </p>
      )}
      {view.data.blocks.map((b) => (
        <section
          className="panel stack"
          key={b.blockKey}
          aria-labelledby={`b-${b.blockKey}`}
        >
          <div className="editor-toolbar">
            <span
              className="pill"
              data-tone={b.state === "prepared" ? undefined : "pending"}
            >
              {b.state === "prepared" ? "Preparado" : "Nuevo"}
            </span>
          </div>
          <h2 id={`b-${b.blockKey}`}>{b.name}</h2>
          {b.songs.map((s) => (
            <div key={s.songId}>
              <h3>{s.title}</h3>
              {s.lyrics ? (
                <pre className="muted" style={{ whiteSpace: "pre-wrap" }}>
                  {s.lyrics}
                </pre>
              ) : (
                <p className="muted">Sin letra todavía.</p>
              )}
            </div>
          ))}
          {b.notes.map((n) => (
            <div key={n.id}>
              <h3>
                {n.title}
                {n.byProduction ? " · cargada por Producción" : ""}
              </h3>
              <pre className="muted" style={{ whiteSpace: "pre-wrap" }}>
                {n.lyrics}
              </pre>
            </div>
          ))}
          <ul style={{ margin: 0, paddingLeft: "var(--space-4)" }}>
            {linkRows
              .filter((l) => l.blockKey === b.blockKey)
              .map((l) => (
                <li key={l.id}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer">
                    {l.label}
                  </a>
                  <span className="muted"> · {externalService(l.url)}</span>
                </li>
              ))}
          </ul>
          {!view.data.locked && (
            <>
              {caps.canMark && b.state === "new" && (
                <form action={markPrepared}>
                  <input type="hidden" name="meetingId" value={id} />
                  <input type="hidden" name="blockKey" value={b.blockKey} />
                  <input
                    type="hidden"
                    name="contentVersion"
                    value={b.contentVersion}
                  />
                  <SubmitButton>Marcar como preparado</SubmitButton>
                </form>
              )}
              {(caps.canNoteAll || caps.noteBlocks.includes(b.blockKey)) && (
                <details className="panel">
                  <summary>
                    Cargar canción y letra de un grupo o especial
                  </summary>
                  <form action={addNote} className="stack">
                    <input type="hidden" name="meetingId" value={id} />
                    <input type="hidden" name="blockKey" value={b.blockKey} />
                    <label className="field">
                      Canción
                      <input name="title" required maxLength={120} />
                    </label>
                    <label className="field">
                      Letra
                      <textarea
                        name="lyrics"
                        required
                        rows={6}
                        maxLength={20000}
                      />
                    </label>
                    <SubmitButton variant="outline">Cargar</SubmitButton>
                  </form>
                </details>
              )}
              {caps.canLink && (
                <details className="panel">
                  <summary>Agregar enlace (Canva, Drive…)</summary>
                  <form action={addLink} className="stack">
                    <input type="hidden" name="meetingId" value={id} />
                    <input type="hidden" name="blockKey" value={b.blockKey} />
                    <label className="field">
                      Nombre
                      <input name="label" required maxLength={80} />
                    </label>
                    <label className="field">
                      Enlace
                      <input name="url" type="url" required maxLength={2048} />
                    </label>
                    <SubmitButton variant="outline">
                      Agregar enlace
                    </SubmitButton>
                  </form>
                </details>
              )}
            </>
          )}
        </section>
      ))}
      {!view.data.blocks.length && (
        <p className="empty">Todavía no hay material en esta reunión.</p>
      )}
    </>
  );
}
