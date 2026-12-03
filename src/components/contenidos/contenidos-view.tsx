import { ConfirmForm } from "@/components/confirm-form";
import { notFound } from "next/navigation";
import {
  RequiredLabel,
  RequiredLegend,
  RequiredMark,
} from "@/components/ui/required";
import { SongLinks } from "@/components/song-links";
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

function valueOrNull(value: unknown) {
  return typeof value === "string" ? value : null;
}
type Item = Record<string, unknown> & { id: string; title: string };
const sections: { kind: CatalogKind; label: string }[] = [
  { kind: "series", label: "Series" },
  { kind: "songs", label: "Canciones" },
  { kind: "announcements", label: "Anuncios" },
  { kind: "messages", label: "Mensajes" },
  { kind: "resources", label: "Recursos" },
];

export type ContentsQuery = {
  error?: string;
  ok?: string;
  cleanup?: string;
  vista?: string;
  periodo?: string;
  filtro?: string;
};

/**
 * A series' own count beats the dated list, which only covers a window of
 * meetings and none the person cannot see. Null keeps the usual label.
 */
function seriesUsage(
  hasPrivate: boolean,
  total: number | undefined,
  dates: string[] | undefined,
) {
  if (hasPrivate) return "Usada en reuniones privadas";
  if (!total || dates?.length) return null;
  return `Usada en ${total} ${total === 1 ? "reunión" : "reuniones"}`;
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
      a.client.from(kind).select("*").eq("org_id", a.orgId).order("title"),
    ),
    a.client
      .from("people")
      .select("id,first_name,last_name")
      .eq("org_id", a.orgId)
      .eq("active", true)
      .order("first_name"),
    query,
    a.client.rpc("message_preachers", { p_org: a.orgId }),
    a.client.rpc("preacher_controls", { p_org: a.orgId }),
  ]);
  const preacherRows = (
    Array.isArray((queries[7] as { data: unknown }).data)
      ? (queries[7] as { data: unknown[] }).data
      : []
  ) as { messageId: string; hidden: boolean; personId: string | null }[];
  const controls = ((queries[8] as { data: unknown }).data ?? {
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
    (!params.vista && (params.ok || params.error || params.cleanup))
      ? "catalogo"
      : "reunion";
  if (queries.slice(0, 6).some((result) => "error" in result && result.error))
    throw new Error("No se pudieron cargar los contenidos.");
  const rows = queries.slice(0, 5) as { data: Item[] | null }[];
  const peopleResult = queries[5] as {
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
  await Promise.all(
    (rows[0].data ?? []).map(async (row) => {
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
  const contents = await loadContentsByMeeting(
    a.client,
    a.orgId,
    today,
    preacherNames,
  );
  const usage = contents.usage as Record<CatalogKind, Map<string, string[]>>;
  return (
    <>
      <div className="page-heading page-heading-row">
        <div>
          <h2>Contenidos reutilizables</h2>
        </div>
      </div>
      <CatalogNotice />
      {params.cleanup && (
        <div className="notice" role="status">
          El catálogo se actualizó, pero quedó una limpieza de archivo
          pendiente. Podés reintentar sin perder el cambio.
          <form action={retryResourceFileCleanup}>
            <SubmitButton variant="outline">Reintentar limpieza</SubmitButton>
          </form>
        </div>
      )}
      <nav className="enlaces-tabs" aria-label="Vistas de Contenidos">
        <Link
          href={recursosHref("contenidos", { vista: "reunion" })}
          aria-current={view === "reunion" ? "page" : undefined}
        >
          Por reunión
        </Link>
        <Link
          href={recursosHref("contenidos", { vista: "catalogo" })}
          aria-current={view === "catalogo" ? "page" : undefined}
        >
          Catálogo
        </Link>
      </nav>
      {view === "reunion" && (
        <ContentsByMeeting
          upcoming={contents.upcoming}
          past={contents.past}
          period={params.periodo === "pasadas" ? "pasadas" : "proximas"}
          onlyMissing={params.filtro === "faltantes"}
        />
      )}
      {view === "catalogo" &&
        sections.map(({ kind, label }, index) => (
          <section id={kind} className="panel" key={kind}>
            <h2>{label}</h2>
            {kind === "songs" && (
              <p>
                <Link href={recursosHref("canciones")}>
                  Ver biblioteca de canciones
                </Link>
              </p>
            )}
            <details>
              <summary>Agregar {label.toLowerCase()}</summary>
              <ItemForm
                kind={kind}
                series={series}
                people={people}
                preacher={{ canSee: true, canHide: controls.canHide }}
              />
            </details>
            {kind === "resources" && (
              <details>
                <summary>Subir archivo privado</summary>
                <form action={uploadResource} className="editor-fields">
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
                </form>
              </details>
            )}
            <ul className="member-list">
              {(rows[index].data ?? []).map((item) => (
                <li key={item.id}>
                  <h3>{item.title}</h3>
                  {kind === "series" && Boolean(item.archived_at) && (
                    <p className="muted">Archivada</p>
                  )}
                  <p className="muted enlaces-usage">
                    {(kind === "series" &&
                      seriesUsage(
                        lockedSeries.has(item.id),
                        seriesCounts.get(item.id),
                        usage[kind]?.get(item.id),
                      )) ||
                      usageText(
                        usage[kind]?.get(item.id) ?? [],
                        today,
                        shortDateLabel,
                      )}
                  </p>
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
                  {kind === "songs" && (
                    <SongLinks
                      spotifyUrl={valueOrNull(item.spotify_url)}
                      youtubeUrl={valueOrNull(item.youtube_url)}
                    />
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
                        <p className="muted">
                          {new URL(item.url).hostname} · El enlace no cambia los
                          permisos del proveedor. Compartí el archivo con tu
                          equipo desde Drive o Canva.
                        </p>
                      </>
                    )}

                  {kind === "resources" && item.storage_path ? (
                    <>
                      <p>
                        <Link href={`/recursos/${item.id}`}>
                          Abrir archivo privado
                        </Link>
                      </p>
                      <details>
                        <summary>Reemplazar archivo privado</summary>
                        <p className="muted">
                          Solo si el recurso aún no está vinculado a ninguna
                          actividad o anuncio. El nuevo archivo usa otra ruta
                          privada; el anterior se limpia después de confirmar el
                          cambio.
                        </p>
                        <form
                          action={replaceResourceFile}
                          className="editor-fields"
                        >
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
                            <RequiredLabel>
                              Archivo nuevo (máximo 5 MB)
                            </RequiredLabel>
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
                        </form>
                      </details>
                      <details>
                        <summary>Eliminar archivo privado</summary>
                        <p className="muted">
                          Solo si no está en uso. Se quitará del catálogo y se
                          limpiará el archivo.
                        </p>
                        <form
                          action={deleteResourceFile}
                          className="editor-fields"
                        >
                          <input type="hidden" name="id" value={item.id} />
                          <input
                            type="hidden"
                            name="oldPath"
                            value={String(item.storage_path)}
                          />
                          <label>
                            <input
                              type="checkbox"
                              name="confirm"
                              value="yes"
                              required
                            />{" "}
                            Confirmo que quiero eliminar este recurso
                            <RequiredMark />
                          </label>
                          <SubmitButton variant="danger">
                            Eliminar archivo privado
                          </SubmitButton>
                        </form>
                      </details>
                    </>
                  ) : (
                    <>
                      <details>
                        <summary>Editar</summary>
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
                              preacherRows.find((r) => r.messageId === item.id)
                                ?.personId ?? "",
                            ),
                            preacherHidden:
                              preacherRows.find((r) => r.messageId === item.id)
                                ?.hidden ?? false,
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
                              !preacherRows.find((r) => r.messageId === item.id)
                                ?.hidden,
                            canHide: controls.canHide,
                          }}
                        />
                      </details>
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
                          seriesCounts.get(item.id) === 0)) && (
                        <ConfirmForm
                          action={deleteCatalogItem}
                          confirm={{
                            title: "¿Eliminar este elemento?",
                            description:
                              "Se borra de la biblioteca y no se puede deshacer.",
                            confirmLabel: "Eliminar",
                          }}
                        >
                          <input type="hidden" name="kind" value={kind} />
                          <input type="hidden" name="id" value={item.id} />
                          <SubmitButton variant="danger">Eliminar</SubmitButton>
                        </ConfirmForm>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
            {!rows[index].data?.length && (
              <p className="muted">Todavía no hay registros.</p>
            )}
          </section>
        ))}
    </>
  );
}
