import { KeepForm } from "@/components/keep-form";
import { ConfirmForm } from "@/components/confirm-form";
import { notFound } from "next/navigation";
import {
  RequiredLabel,
  RequiredLegend,
  RequiredMark,
} from "@/components/ui/required";
import { externalService } from "@/lib/media-links";
import { safeUrl } from "@/lib/editor/model";
import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import {
  editorContext,
  EditorPermissionDeniedError,
} from "@/lib/editor/server";
import type { CatalogKind } from "@/lib/editor/catalog-input";
import {
  deleteCatalogItem,
  setSeriesArchived,
} from "@/app/(interno)/cronograma/contenidos/actions";
import { argentinaDate } from "@/lib/schedule-list";
import { shortDateLabel } from "@/lib/date-label";
import { shortDayLabelYear } from "@/lib/home-emphasis";
import { previewPath } from "@/lib/materials-desk";
import { CatalogDesk, type CatalogEntry } from "./catalog-desk";
import { loadContentsByMeeting } from "@/lib/contents/load";
import { usageText } from "@/lib/contents/by-meeting";
import { ContentsByMeeting } from "@/components/contents/by-meeting-view";
import {
  CatalogForm as ItemForm,
  CatalogNotice,
} from "@/components/catalog/catalog-form";
import {
  uploadResource,
  replaceResourceFile,
  deleteResourceFile,
  retryResourceFileCleanup,
} from "@/app/(interno)/cronograma/contenidos/upload";
import { recursosHref } from "@/app/(interno)/recursos/tabs";
import { CatalogPicker } from "@/components/contenidos/catalog-picker";
import { readAll } from "@/lib/read-all";

type Item = Record<string, unknown> & { id: string; title: string };
// Songs are not here: they are edited in «Canciones».
type Kind = Exclude<CatalogKind, "songs">;
const sections: { kind: Kind; label: string; one: string; many: string }[] = [
  { kind: "series", label: "Series", one: "serie", many: "series" },
  {
    kind: "announcements",
    label: "Anuncios",
    one: "anuncio",
    many: "anuncios",
  },
  { kind: "messages", label: "Mensajes", one: "mensaje", many: "mensajes" },
  { kind: "resources", label: "Recursos", one: "recurso", many: "recursos" },
];
const RESOURCE_TYPES: Record<string, string> = {
  link: "Enlace",
  image: "Imagen",
  slide: "Placa",
  document: "Documento",
};
/** Rows shown before «Ver N más». */
const VISIBLE = 20;

export type ContentsQuery = {
  error?: string;
  ok?: string;
  cleanup?: string;
  vista?: string;
  periodo?: string;
  filtro?: string;
  tipo?: string;
};

/**
 * A series' own count beats the dated list, which only covers a window of
 * meetings and none the person cannot see. Null keeps the usual label.
 */
function seriesUsage(
  hasPrivate: boolean,
  total: number | undefined,
  dates: string[] | undefined,
  messages = 0,
) {
  if (hasPrivate) return "Usada en reuniones privadas";
  if (total && !dates?.length)
    return `Usada en ${total} ${total === 1 ? "reunión" : "reuniones"}`;
  // A message that names the series uses it even with no meeting in it.
  if (!total && !dates?.length && messages > 0)
    return `Usada en ${messages} ${messages === 1 ? "mensaje" : "mensajes"}`;
  return null;
}

/**
 * Pestaña «Contenidos reutilizables» de «Recursos»: la misma pantalla que vivía
 * en `/cronograma/contenidos`, con su permiso de siempre (`editorContext`: solo
 * quien coordina). Las vistas internas («Por reunión» y «Catálogo») siguen en la
 * dirección, ahora como `?tab=contenidos&vista=…`.
 */
export async function ContenidosView({ query }: { query: ContentsQuery }) {
  let a: Awaited<ReturnType<typeof editorContext>>;
  try {
    a = await editorContext();
  } catch (error) {
    if (error instanceof EditorPermissionDeniedError) notFound();
    throw error;
  }
  const queries = await Promise.all([
    ...sections.map(({ kind }) =>
      readAll(
        () =>
          a.client.from(kind).select("*").eq("org_id", a.orgId).order("title"),
        ["id"],
      ),
    ),
    readAll(
      () =>
        a.client
          .from("people")
          .select("id,first_name,last_name")
          .eq("org_id", a.orgId)
          .eq("active", true)
          .order("first_name"),
      ["id"],
    ),
    query,
    a.client.rpc("message_preachers", { p_org: a.orgId }),
    a.client.rpc("preacher_controls", { p_org: a.orgId }),
  ]);
  const preacherRows = (
    Array.isArray((queries[6] as { data: unknown }).data)
      ? (queries[6] as { data: unknown[] }).data
      : []
  ) as { messageId: string; hidden: boolean; personId: string | null }[];
  const controls = ((queries[7] as { data: unknown }).data ?? {
    canSee: false,
    canHide: false,
  }) as {
    canSee: boolean;
    canHide: boolean;
  };
  const params = query;
  // Saving or deleting happens in the catalog, so those redirects land there.
  const view =
    params.vista === "catalogo" ||
    (!params.vista &&
      (params.ok || params.error || params.cleanup || params.tipo))
      ? "catalogo"
      : "reunion";
  if (queries.slice(0, 5).some((result) => "error" in result && result.error))
    throw new Error("No se pudieron cargar los contenidos.");
  const rows = queries.slice(0, 4) as { data: Item[] | null }[];
  const peopleResult = queries[4] as {
    data: { id: string; first_name: string; last_name: string }[] | null;
  };
  const series = (rows[0].data ?? []).map((entry) => ({
    id: entry.id,
    title: entry.title,
  }));
  // CRONO-7: the member count the person saw when opening the form; the rename
  // guard compares it with the live count, so it must come from here.
  const seriesCounts = new Map<string, number>();
  // Series the person may not rename: it includes meetings they cannot see.
  const lockedSeries = new Set<string>();
  // Messages that name each series: they use it as much as a meeting does.
  const messagesBySeries = new Map<string, number>();
  for (const message of (rows[2].data ?? []) as Item[])
    if (typeof message.series_id === "string")
      messagesBySeries.set(
        message.series_id,
        (messagesBySeries.get(message.series_id) ?? 0) + 1,
      );
  const people = (peopleResult.data ?? []).map((person) => ({
    id: person.id,
    title: `${person.first_name} ${person.last_name}`,
  }));
  const today = argentinaDate();
  // The preacher's name follows the same rule as the edit form: a hidden name
  // is shown as «Predicador» to anyone who may not see it.
  const personName = new Map(people.map((entry) => [entry.id, entry.title]));
  const preacherNames = new Map<string, string>();
  for (const row of preacherRows)
    if (row.personId && (controls.canSee || !row.hidden))
      preacherNames.set(row.messageId, personName.get(row.personId) ?? "");
  const [contents] = await Promise.all([
    loadContentsByMeeting(a.client, a.orgId, today, preacherNames),
    ...(rows[0].data ?? []).map(async (row) => {
      const summary = await a.client.rpc("series_summary", {
        p_series: row.id,
      });
      const value = summary.data as {
        count?: number;
        canRename?: boolean;
      } | null;
      if (!summary.error && value?.canRename === false)
        lockedSeries.add(row.id);
      if (!summary.error && typeof value?.count === "number")
        seriesCounts.set(row.id, value.count);
    }),
  ]);
  const usage = contents.usage as Record<CatalogKind, Map<string, string[]>>;
  const found = sections.findIndex((s) => s.kind === params.tipo);
  const openKind = sections[found >= 0 ? found : 1].kind;
  const panelOf = (index: number) => {
    const { kind, label, one, many } = sections[index];
    const items = rows[index].data ?? [];
    const usedText = (item: Item) =>
      (kind === "series" &&
        seriesUsage(
          lockedSeries.has(item.id),
          seriesCounts.get(item.id),
          usage[kind]?.get(item.id),
          messagesBySeries.get(item.id) ?? 0,
        )) ||
      usageText(usage[kind]?.get(item.id) ?? [], today, shortDateLabel);
    const readsOf = (item: Item) => (
      <>
        {kind === "messages" &&
          typeof item.slides_url === "string" &&
          safeUrl.safeParse(item.slides_url).success && (
            <p>
              <a
                href={item.slides_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir diapositivas ↗
              </a>
            </p>
          )}
        {kind === "resources" && typeof item.note === "string" && (
          <p className="muted">{item.note}</p>
        )}
        {kind === "resources" &&
          typeof item.url === "string" &&
          safeUrl.safeParse(item.url).success && (
            <>
              <a
                className="button button-outline"
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir {externalService(item.url)} ↗
              </a>
              <p className="muted">{new URL(item.url).hostname}</p>
            </>
          )}
      </>
    );
    const editsOf = (item: Item) => (
      <>
        {kind === "resources" && item.storage_path ? (
          <>
            <p>
              <Link href={`/recursos/${item.id}`}>Abrir archivo privado</Link>
            </p>
            <details>
              <summary>Reemplazar archivo privado</summary>
              <p className="muted">
                Solo si no está en uso. El archivo anterior se borra.
              </p>
              <KeepForm action={replaceResourceFile} className="editor-fields">
                <RequiredLegend />
                <input type="hidden" name="id" value={item.id} />
                <input
                  type="hidden"
                  name="oldPath"
                  value={String(item.storage_path)}
                />
                <label className="field">
                  <RequiredLabel>Título</RequiredLabel>
                  <input
                    name="title"
                    defaultValue={item.title}
                    required
                    maxLength={200}
                  />
                </label>
                <label className="field">
                  <RequiredLabel>Archivo nuevo (máximo 5 MB)</RequiredLabel>
                  <input
                    name="file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    required
                  />
                </label>
                <SubmitButton variant="outline">
                  Reemplazar archivo
                </SubmitButton>
              </KeepForm>
            </details>
            <details>
              <summary>Eliminar archivo privado</summary>
              <p className="muted">
                Solo si no está en uso. Se quitará del catálogo y se limpiará el
                archivo.
              </p>
              <KeepForm action={deleteResourceFile} className="editor-fields">
                <input type="hidden" name="id" value={item.id} />
                <input
                  type="hidden"
                  name="oldPath"
                  value={String(item.storage_path)}
                />
                <label>
                  <input type="checkbox" name="confirm" value="yes" required />{" "}
                  Confirmo que quiero eliminar este recurso
                  <RequiredMark />
                </label>
                <SubmitButton variant="danger">
                  Eliminar archivo privado
                </SubmitButton>
              </KeepForm>
            </details>
          </>
        ) : (
          <>
            {kind === "series" && (
              <p className="muted">
                {lockedSeries.has(item.id)
                  ? "Para cambiar esta serie completa, contactá a Admin."
                  : seriesCounts.get(item.id) === 1
                    ? "El nombre cambia en la única reunión de la serie, aunque ya esté terminada."
                    : `El nombre cambia en las ${seriesCounts.get(item.id) ?? 0} reuniones de la serie, también las terminadas.`}
              </p>
            )}
            <ItemForm
              kind={kind}
              expectedCount={seriesCounts.get(item.id)}
              item={{
                id: item.id,
                title: item.title,
                artist: String(item.artist ?? ""),
                spotifyUrl: String(item.spotify_url ?? ""),
                youtubeUrl: String(item.youtube_url ?? ""),
                bpm: item.bpm == null ? "" : String(item.bpm),
                lyricsUrl: String(item.lyrics_url ?? ""),
                description: String(item.description ?? ""),
                seriesId: String(item.series_id ?? ""),
                preacherPersonId: String(
                  preacherRows.find((r) => r.messageId === item.id)?.personId ??
                    "",
                ),
                preacherHidden:
                  preacherRows.find((r) => r.messageId === item.id)?.hidden ??
                  false,
                url: String(item.url ?? ""),
                resourceType: String(item.resource_type ?? "link"),
                slidesUrl: String(item.slides_url ?? ""),
                note: String(item.note ?? ""),
                active: item.active === true,
              }}
              series={series}
              people={people}
              preacher={{
                canSee:
                  controls.canSee ||
                  !preacherRows.find((r) => r.messageId === item.id)?.hidden,
                canHide: controls.canHide,
              }}
            />
            {kind === "series" && (
              <form action={setSeriesArchived}>
                <input type="hidden" name="id" value={item.id} />
                <input
                  type="hidden"
                  name="archived"
                  value={item.archived_at ? "no" : "yes"}
                />
                <SubmitButton variant="outline">
                  {item.archived_at ? "Reactivar" : "Archivar"}
                </SubmitButton>
              </form>
            )}
            {/* The database only deletes an empty series. */}
            {(kind !== "series" ||
              (!lockedSeries.has(item.id) &&
                seriesCounts.get(item.id) === 0 &&
                !messagesBySeries.get(item.id))) && (
              <ConfirmForm
                action={deleteCatalogItem}
                confirm={{
                  title: "¿Eliminar este elemento?",
                  description:
                    "Se borra de la biblioteca y no se puede deshacer.",
                  confirmLabel: "Eliminar",
                  destructive: true,
                }}
              >
                <input type="hidden" name="kind" value={kind} />
                <input type="hidden" name="id" value={item.id} />
                <SubmitButton variant="danger">Eliminar</SubmitButton>
              </ConfirmForm>
            )}
          </>
        )}
      </>
    );
    const safeHref = (value: unknown) =>
      typeof value === "string" && safeUrl.safeParse(value).success
        ? value
        : null;
    const linkOf = (item: Item) => {
      if (kind === "resources" && item.storage_path)
        return { href: `/recursos/${item.id}`, external: false };
      const href = safeHref(
        kind === "messages"
          ? item.slides_url
          : kind === "resources"
            ? item.url
            : null,
      );
      return href ? { href, external: true } : null;
    };
    // Built once: the row and the desk share it, so it is sent once.
    const edits = new Map(items.map((item) => [item.id, editsOf(item)]));
    const rowOf = (item: Item) => (
      <details className="fold-row" name="catalog-row" key={item.id}>
        <summary>
          <strong>{item.title}</strong>
          <small>
            {kind === "series" && item.archived_at ? "Archivada · " : ""}
            {usedText(item)}
          </small>
        </summary>
        <div className="fold-body">
          {readsOf(item)}
          {edits.get(item.id)}
        </div>
      </details>
    );
    const subOf = (item: Item) => {
      if (kind === "series")
        return item.archived_at ? "Serie · archivada" : "Serie";
      if (kind === "announcements") return "Anuncio";
      if (kind === "messages") {
        const named = series.find((s) => s.id === item.series_id);
        return named ? `Mensaje · Serie ${named.title}` : "Mensaje";
      }
      return item.storage_path
        ? "Archivo privado"
        : (RESOURCE_TYPES[String(item.resource_type)] ?? "Enlace");
    };
    const entries: CatalogEntry[] = items.map((item) => ({
      id: item.id,
      title: item.title,
      sub: [
        subOf(item),
        kind === "resources" && !item.storage_path && safeHref(item.url)
          ? new URL(String(item.url)).hostname
          : null,
      ]
        .filter(Boolean)
        .join(" · "),
      note:
        kind === "resources" && typeof item.note === "string" && item.note
          ? item.note
          : null,
      link: linkOf(item),
      icon: kind === "resources" ? String(item.resource_type ?? "link") : kind,
      used: usedText(item),
      image:
        kind === "resources" ? previewPath(item.id, item.storage_path) : null,
      places: (contents.places?.[kind].get(item.id) ?? []).map((place) => ({
        meetingId: place.meetingId,
        day: shortDayLabelYear(place.date, today.slice(0, 4)),
        title: place.title,
        activity: place.activity,
      })),
      body: <div className="fold-body">{edits.get(item.id)}</div>,
    }));
    const addForm = (
      <div className="panel">
        <ItemForm
          key={kind}
          kind={kind}
          series={series}
          people={people}
          preacher={{ canSee: true, canHide: controls.canHide }}
        />
      </div>
    );
    const upload = kind === "resources" && (
      <details>
        <summary>Subir archivo privado</summary>
        <KeepForm action={uploadResource} className="editor-fields">
          <RequiredLegend />
          <label className="field">
            <RequiredLabel>Título</RequiredLabel>{" "}
            <input name="title" required maxLength={200} />
          </label>
          <label className="field">
            <RequiredLabel>Imagen o PDF (máximo 5 MB)</RequiredLabel>
            <input
              name="file"
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              required
            />
          </label>
          <SubmitButton>Subir recurso</SubmitButton>
        </KeepForm>
      </details>
    );
    const help = kind === "resources" && (
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <p>
          Agregar el enlace no da acceso al archivo: compartilo con tu equipo
          desde Drive o Canva.
        </p>
      </details>
    );
    const phone = (
      <section id={kind} aria-label={label}>
        <div className="catalog-head">
          <details className="catalog-add">
            <summary>+ {one[0].toUpperCase() + one.slice(1)}</summary>
            {addForm}
          </details>
        </div>
        {upload}
        {items.length > 0 && (
          <div className="fold-list">{items.slice(0, VISIBLE).map(rowOf)}</div>
        )}
        {items.length > VISIBLE && (
          <details className="attention-more">
            <summary>Ver {items.length - VISIBLE} más</summary>
            <div className="fold-list">{items.slice(VISIBLE).map(rowOf)}</div>
          </details>
        )}
        {!items.length && <p className="muted">Todavía no hay {many}.</p>}
        {help}
      </section>
    );
    return (
      <CatalogDesk
        kind={kind}
        label={label}
        one={one}
        many={many}
        entries={entries}
        add={
          <>
            {addForm}
            {upload}
          </>
        }
        help={help}
      >
        {phone}
      </CatalogDesk>
    );
  };

  return (
    <>
      <h2 className="sr-only">Contenidos reutilizables</h2>
      <CatalogNotice />
      {params.cleanup && (
        <div className="notice" role="status">
          Se guardó, pero falta limpiar un archivo.
          <form action={retryResourceFileCleanup}>
            <SubmitButton variant="outline">Reintentar limpieza</SubmitButton>
          </form>
        </div>
      )}
      <CatalogPicker
        initial={view === "reunion" ? "reunion" : openKind}
        fallbackType={openKind}
        options={[
          {
            name: "reunion",
            label: "Por reunión",
            href: recursosHref("contenidos", { vista: "reunion" }),
            panel: (
              <ContentsByMeeting
                upcoming={contents.upcoming}
                past={contents.past}
                period={params.periodo === "pasadas" ? "pasadas" : "proximas"}
                onlyMissing={params.filtro === "faltantes"}
              />
            ),
          },
          ...sections.map((section, index) => ({
            name: section.kind,
            label: section.label,
            href: recursosHref("contenidos", {
              vista: "catalogo",
              tipo: section.kind,
            }),
            panel: panelOf(index),
          })),
        ]}
      />
    </>
  );
}
