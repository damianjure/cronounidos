import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { isUuid } from "@/lib/is-uuid";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { externalService } from "@/lib/media-links";
import { errorMessage } from "@/lib/music/errors";
import { loadMeetingNav } from "@/lib/meeting-nav";
import {
  blockLinks,
  lyricsReviewChanges,
  lyricsReviews,
  materialCapabilities,
  materialView,
  messageSlides,
} from "@/lib/music/repertoire";
import { LyricsActions } from "@/components/lyrics-actions";
import { LyricsChange } from "@/components/lyrics-change";
import {
  addLink,
  addNote,
  markLyricsReviewed,
  markPrepared,
  removeLink,
} from "./actions";
import { MeetingMore } from "@/components/meeting/meeting-heading";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { KeepForm } from "@/components/keep-form";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

const okText: Record<string, string> = {
  preparado: "Material marcado como preparado.",
  nota: "Canción y letra cargadas. La actividad vuelve a «Nuevo» hasta que Multimedia lo revise.",
  enlace: "Enlace agregado.",
  "enlace-quitado": "Enlace quitado.",
  "letra-revisada": "Letra marcada como revisada.",
  "letra-propresenter":
    "Marcada como actualizada en ProPresenter: la letra quedó revisada.",
  "letra-todas": "Letra marcada como revisada en todas las reuniones abiertas.",
};

export const metadata = { title: "Material" };

export default async function Material({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; volver?: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const query = await searchParams;
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const found = await a.client.rpc("get_material", { p_meeting: id });
  const view = materialView.safeParse(found.data);
  if (found.error || !view.success)
    return (
      <>
        <Link className="back-link" href="/recursos?tab=materiales">
          <ChevronLeft size={18} aria-hidden="true" />
          Materiales
        </Link>
        <h1>Material</h1>
        <p className="notice">
          El material de Multimedia lo ven Multimedia, Coordinación y Admin.
        </p>
      </>
    );
  // The meeting's name goes under the title; the header below already says the
  // date. The read is cached per request, so the header does not repeat it. It
  // also tells why a refused save is locked.
  const meeting = await loadMeetingNav(id);
  const meetingName = meeting.kind === "loaded" ? meeting.data.title : "";
  const status = meeting.kind === "loaded" ? meeting.data.status : undefined;
  // MC-8: independent reads, one round.
  const [linksRaw, reviewsRaw, capsRaw, changesRaw, slidesRaw] =
    await Promise.all([
      a.client.rpc("list_block_links", { p_meeting: id }),
      a.client.rpc("lyrics_review_status", { p_meeting: id }),
      a.client.rpc("material_capabilities", { p_meeting: id }),
      a.client.rpc("lyrics_review_changes", { p_meeting: id }),
      // Only the link of the slides Coordinación passed on, never the message.
      a.client.rpc("get_message_slides", { p_meeting: id }),
    ]);
  const links = blockLinks.safeParse(linksRaw.data);
  const linkRows = links.success ? links.data : [];
  const slidesParsed = slidesRaw.error
    ? null
    : messageSlides.safeParse(slidesRaw.data);
  const slidesFailed = !slidesParsed?.success;
  const slideRows = slidesParsed?.success ? slidesParsed.data : [];
  const inView = new Set(view.data.blocks.map((b) => b.blockKey));
  // Activities that only have slides: no song, note or state to show.
  const slideOnly = [
    ...new Map(
      slideRows
        .filter((r) => !inView.has(r.blockKey))
        .map((r) => [r.blockKey, r]),
    ).values(),
  ].sort((x, y) => x.position - y.position);
  const slideLink = (url: string) => (
    <li key={url} className="link-row">
      <span className="link-text">
        <a href={url} target="_blank" rel="noopener noreferrer">
          Diapositivas
        </a>
        {externalService(url) !== "Enlace externo" && (
          <span className="muted">· {externalService(url)}</span>
        )}
      </span>
    </li>
  );
  const reviews = lyricsReviews.safeParse(reviewsRaw.data);
  const reviewRows = reviews.success ? reviews.data : [];
  // What each pending correction changed; without it the row just omits the fold.
  const changes = lyricsReviewChanges.safeParse(changesRaw.data);
  const changesBySong = new Map(
    (changes.success ? changes.data : []).map((c) => [c.songId, c] as const),
  );
  // The review row offers the lyric itself, so it is not hunted down in its block.
  const lyricsBySong = new Map(
    view.data.blocks.flatMap((b) =>
      b.songs.flatMap((s) => (s.lyrics ? [[s.songId, s.lyrics] as const] : [])),
    ),
  );
  // Without the answer, show nothing writable: the actions re-check anyway.
  const capsParsed = materialCapabilities.safeParse(capsRaw.data);
  const caps = capsParsed.success
    ? capsParsed.data
    : { canMark: false, canLink: false, canNoteAll: false, noteBlocks: [] };
  return (
    <>
      <div className="page-heading page-heading-detail meeting-heading">
        <Link className="back-link" href="/recursos?tab=materiales">
          <ChevronLeft size={18} aria-hidden="true" />
          Materiales
        </Link>
        <div className="page-heading-title">
          <h1>Material de Multimedia</h1>
          {meetingName && (
            <p className="muted material-meeting">{meetingName}</p>
          )}
        </div>
        {meeting.kind === "loaded" && (
          <div className="page-heading-actions">
            <MeetingMore id={id} nav={meeting.data} />
          </div>
        )}
      </div>
      <MeetingNav
        id={id}
        moment="preparar"
        sub="material"
        volver={query.volver}
        share={false}
      />
      {query.ok && okText[query.ok] && (
        <p className="notice" role="status">
          {okText[query.ok]}
        </p>
      )}
      {query.error && (
        <p className="notice" role="alert">
          {errorMessage(query.error, status)}
        </p>
      )}
      {slidesFailed && (
        <p className="notice" role="alert">
          No se pudieron cargar las diapositivas.
        </p>
      )}
      {reviewRows.length > 0 && (
        <section className="panel stack" aria-labelledby="lyrics-reviews">
          <h2 id="lyrics-reviews">Letras corregidas</h2>
          <ul className="list-indent">
            {reviewRows.map((r) => (
              <li key={r.songId} className="review-row">
                <span>
                  <strong>{r.title}</strong>{" "}
                  {r.status === "pending" ? (
                    <span className="st" data-tone="warn">
                      Para revisar
                    </span>
                  ) : (
                    <span className="st" data-tone="ok">
                      <span aria-hidden="true">✓ </span>
                      {r.via === "propresenter"
                        ? "Actualizada en ProPresenter"
                        : "Revisada"}
                      {r.by ? ` por ${r.by}` : ""}
                    </span>
                  )}
                </span>
                {r.status === "pending" && lyricsBySong.get(r.songId) && (
                  <LyricsActions
                    lyrics={lyricsBySong.get(r.songId)!}
                    title={r.title}
                  />
                )}
                {r.status === "pending" && changesBySong.get(r.songId) && (
                  <LyricsChange
                    previous={changesBySong.get(r.songId)!.previous}
                    current={changesBySong.get(r.songId)!.current}
                    by={changesBySong.get(r.songId)!.by}
                  />
                )}
                {r.status === "pending" &&
                  caps.canMark &&
                  !view.data.locked && (
                    <form action={markLyricsReviewed} className="review-row">
                      <input type="hidden" name="meetingId" value={id} />
                      <input type="hidden" name="songId" value={r.songId} />
                      {(changesBySong.get(r.songId)?.otherMeetings ?? 0) >
                        0 && (
                        <label className="check-row">
                          <input type="checkbox" name="all" />
                          {changesBySong.get(r.songId)!.otherMeetings === 1
                            ? "También en la otra reunión abierta donde está pendiente"
                            : `También en las ${changesBySong.get(r.songId)!.otherMeetings} reuniones abiertas donde está pendiente`}
                        </label>
                      )}
                      <div className="editor-toolbar">
                        <SubmitButton
                          variant="outline"
                          name="via"
                          value="reviewed"
                        >
                          Revisé la letra
                        </SubmitButton>
                        <SubmitButton
                          variant="outline"
                          name="via"
                          value="propresenter"
                        >
                          Actualicé en ProPresenter
                        </SubmitButton>
                      </div>
                    </form>
                  )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {view.data.blocks.map((b) => (
        <section
          className="panel stack material-block"
          key={b.blockKey}
          aria-labelledby={`b-${b.blockKey}`}
        >
          <div className="material-block-head">
            <h2 id={`b-${b.blockKey}`}>{b.name}</h2>
            <span
              className="st"
              data-tone={b.state === "prepared" ? "ok" : "warn"}
            >
              {b.state === "prepared" && <span aria-hidden="true">✓ </span>}
              {b.state === "prepared" ? "Preparado" : "Nuevo"}
            </span>
          </div>
          {b.songs.map((s) => (
            <div key={s.songId}>
              <h3>{s.title}</h3>
              {s.lyrics ? (
                <>
                  <p className="lyrics-text">{s.lyrics}</p>
                  <LyricsActions lyrics={s.lyrics} title={s.title} />
                </>
              ) : (
                <p className="muted">Sin letra todavía.</p>
              )}
            </div>
          ))}
          {b.notes.map((n) => (
            <div key={n.id}>
              <h3>
                {n.title}
                {n.byProduction ? " · cargada por Coordinación" : ""}
              </h3>
              <p className="lyrics-text">{n.lyrics}</p>
            </div>
          ))}
          <ul className="link-list">
            {slideRows
              .filter((r) => r.blockKey === b.blockKey)
              .map((r) => slideLink(r.url))}
            {linkRows
              .filter((l) => l.blockKey === b.blockKey)
              .map((l) => (
                <li key={l.id} className="link-row">
                  <span className="link-text">
                    <a href={l.url} target="_blank" rel="noopener noreferrer">
                      {l.label}
                    </a>
                    {externalService(l.url) !== "Enlace externo" && (
                      <span className="muted">· {externalService(l.url)}</span>
                    )}
                  </span>
                  {caps.canLink && !view.data.locked && (
                    <form action={removeLink}>
                      <input type="hidden" name="meetingId" value={id} />
                      <input type="hidden" name="linkId" value={l.id} />
                      <SubmitButton variant="outline">Quitar</SubmitButton>
                    </form>
                  )}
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
                  <SubmitButton variant="outline">
                    Marcar como preparado
                  </SubmitButton>
                </form>
              )}
              {(caps.canNoteAll || caps.noteBlocks.includes(b.blockKey)) && (
                <details className="fold-row">
                  <summary>
                    <strong>
                      Cargar canción y letra de un grupo o especial
                    </strong>
                  </summary>
                  <KeepForm action={addNote} className="stack">
                    <UnsavedFields
                      title="¿Salir sin guardar la nota?"
                      description="La nota no se guardó."
                      confirmLabel="Salir sin guardar"
                    />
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
                  </KeepForm>
                </details>
              )}
              {caps.canLink && (
                <details className="fold-row">
                  <summary>
                    <strong>Agregar enlace (Canva, Drive…)</strong>
                  </summary>
                  <KeepForm action={addLink} className="stack">
                    <UnsavedFields
                      title="¿Salir sin guardar el enlace?"
                      description="El enlace no se guardó."
                      confirmLabel="Salir sin guardar"
                    />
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
                  </KeepForm>
                </details>
              )}
            </>
          )}
        </section>
      ))}
      {slideOnly.map((r) => (
        <section
          className="panel stack"
          key={r.blockKey}
          aria-labelledby={`s-${r.blockKey}`}
        >
          <h2 id={`s-${r.blockKey}`}>{r.name}</h2>
          <ul className="link-list">
            {slideRows
              .filter((x) => x.blockKey === r.blockKey)
              .map((x) => slideLink(x.url))}
          </ul>
        </section>
      ))}
      {!view.data.blocks.length && !slideOnly.length && (
        <p className="empty">Todavía no hay material en esta reunión.</p>
      )}
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <p>
          Lo recibido por actividad. «En preparación» hasta que lo marques como
          preparado; si algo cambia, vuelve a «Nuevo» y te avisamos.
        </p>
      </details>
    </>
  );
}
