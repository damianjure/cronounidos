"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { saveCatalogItem } from "@/app/(interno)/cronograma/contenidos/actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
import type { CatalogKind } from "@/lib/editor/catalog-input";
import type { FormResult } from "@/lib/ux-forms";
type Values = {
  title: string;
  artist: string;
  tag?: string;
  spotifyUrl: string;
  youtubeUrl: string;
  bpm: string;
  lyricsUrl: string;
  description: string;
  seriesId: string;
  preacherPersonId: string;
  url: string;
  resourceType: string;
  slidesUrl: string;
  note: string;
  active: boolean;
};
export type CatalogFormItem = { id: string; preacherHidden?: boolean } & Values;
const empty: Values = {
  title: "",
  artist: "",
  tag: "music",
  spotifyUrl: "",
  youtubeUrl: "",
  bpm: "",
  lyricsUrl: "",
  description: "",
  seriesId: "",
  preacherPersonId: "",
  url: "",
  resourceType: "link",
  slidesUrl: "",
  note: "",
  active: true,
};
export function CatalogForm({
  kind,
  item,
  series,
  people,
  preacher = { canSee: true, canHide: false },
  expectedCount,
}: {
  // Series only: members the person saw when opening the form (CRONO-7).
  expectedCount?: number;
  preacher?: { canSee: boolean; canHide: boolean };
  kind: CatalogKind;
  item?: CatalogFormItem;
  series: { id: string; title: string }[];
  people: { id: string; title: string }[];
}) {
  const [values, setValues] = useState<Values>(item ?? empty);
  const [state, action, pending] = useActionState(
    keepOnFailure(async (previous: FormResult, form: FormData) => {
      const result = await saveCatalogItem(previous, form);
      if (result.ok && !item) setValues({ ...empty });
      return result;
    }),
    { message: "" },
  );
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const control = (name: Exclude<keyof Values, "active">) => ({
    ...attrs(name),
    disabled: pending,
    value: values[name],
    onChange: (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => setValues((v) => ({ ...v, [name]: event.target.value })),
  });
  return (
    <form
      ref={formRef}
      action={action}
      onReset={(event) => event.preventDefault()}
      className="editor-fields"
      onSubmit={() => {
        const url = new URL(location.href);
        url.searchParams.delete("ok");
        url.searchParams.delete("error");
        history.replaceState(null, "", url.pathname + url.search + url.hash);
      }}
    >
      <RequiredLegend />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={item?.id ?? state.savedId ?? ""} />
      {expectedCount !== undefined && (
        <input type="hidden" name="expectedCount" value={expectedCount} />
      )}
      <label className="field">
        <RequiredLabel>Título</RequiredLabel>
        <input
          aria-label="Título"
          name="title"
          required
          maxLength={200}
          {...control("title")}
        />
        {fieldError("title")}
      </label>
      {kind === "songs" && (
        <>
          <label className="field">
            Artista
            <input
              aria-label="Artista"
              name="artist"
              maxLength={12000}
              {...control("artist")}
            />
            {fieldError("artist")}
          </label>
          <div className="field-grid">
            <label className="field">
              Spotify (opcional)
              <input
                aria-label="Spotify (opcional)"
                type="url"
                name="spotifyUrl"
                maxLength={2048}
                placeholder="https://open.spotify.com/track/…"
                {...control("spotifyUrl")}
              />
              {fieldError("spotifyUrl")}
              <small>Enlace a una canción, no a una playlist.</small>
            </label>
            <label className="field">
              YouTube (opcional)
              <input
                aria-label="YouTube (opcional)"
                type="url"
                name="youtubeUrl"
                maxLength={2048}
                placeholder="https://www.youtube.com/watch?v=…"
                {...control("youtubeUrl")}
              />
              {fieldError("youtubeUrl")}
              <small>
                Video o enlace corto youtu.be; no se importa el audio.
              </small>
            </label>
          </div>
          <label className="field">
            Etiqueta
            <select aria-label="Etiqueta" name="tag" {...control("tag")}>
              <option value="music">Música</option>
              <option value="choir">Coro</option>
              <option value="both">Coro y Música</option>
            </select>
          </label>
          <div className="field-grid">
            <label className="field">
              Letra o acordes (opcional)
              <input
                aria-label="Letra o acordes (opcional)"
                type="url"
                name="lyricsUrl"
                maxLength={2048}
                placeholder="https://…"
                {...control("lyricsUrl")}
              />
              {fieldError("lyricsUrl")}
            </label>
          </div>
        </>
      )}
      {kind === "announcements" && (
        <label className="field">
          Descripción
          <textarea
            aria-label="Descripción"
            name="description"
            maxLength={12000}
            rows={3}
            {...control("description")}
          />
          {fieldError("description")}
        </label>
      )}
      {(kind === "songs" || kind === "announcements") && (
        <label>
          <input
            type="checkbox"
            name="active"
            checked={values.active}
            disabled={pending}
            onChange={(e) =>
              setValues((v) => ({ ...v, active: e.target.checked }))
            }
          />{" "}
          Activo en el catálogo
        </label>
      )}
      {kind === "messages" && (
        <div className="field-grid">
          <label className="field">
            Serie
            <select aria-label="Serie" name="seriesId" {...control("seriesId")}>
              <option value="">Sin serie</option>
              {series.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.title}
                </option>
              ))}
            </select>
            {fieldError("seriesId")}
          </label>
          {preacher.canSee ? (
            <label className="field">
              Predicador
              <select
                aria-label="Predicador"
                name="preacherPersonId"
                {...control("preacherPersonId")}
              >
                <option value="">Sin predicador</option>
                {people.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                  </option>
                ))}
              </select>
              {fieldError("preacherPersonId")}
            </label>
          ) : (
            <p className="muted">
              El predicador está oculto: solo lo ven Admin, Coordinación, Pastor
              y Multimedia.
            </p>
          )}
          <label className="field">
            Diapositivas (Canva u otro enlace)
            <input
              aria-label="Diapositivas (Canva u otro enlace)"
              type="url"
              name="slidesUrl"
              maxLength={2048}
              placeholder="https://www.canva.com/design/…"
              {...control("slidesUrl")}
            />
            {fieldError("slidesUrl")}
          </label>
          {preacher.canHide && (
            <label className="check">
              <input type="hidden" name="preacherHiddenControl" value="1" />
              <input
                type="checkbox"
                name="preacherHidden"
                defaultChecked={Boolean(item?.preacherHidden)}
              />{" "}
              Ocultar el nombre del predicador (se muestra «Predicador»)
            </label>
          )}
        </div>
      )}
      {kind === "resources" && (
        <div className="field-grid">
          <label className="field">
            <RequiredLabel>
              URL HTTPS (Drive, Canva u otro recurso)
            </RequiredLabel>
            <input
              aria-label="URL HTTPS (Drive, Canva u otro recurso)"
              type="url"
              name="url"
              required
              maxLength={2048}
              {...control("url")}
            />
            {fieldError("url")}
          </label>
          <label className="field">
            Tipo de recurso
            <select
              aria-label="Tipo de recurso"
              name="resourceType"
              {...control("resourceType")}
            >
              <option value="link">Enlace</option>
              <option value="image">Imagen</option>
              <option value="slide">Placa</option>
              <option value="document">Documento</option>
            </select>
            {fieldError("resourceType")}
          </label>
          <label className="field">
            Nota (opcional)
            <textarea
              aria-label="Nota (opcional)"
              name="note"
              maxLength={500}
              rows={2}
              placeholder="Para qué sirve o cuándo usarlo"
              {...control("note")}
            />
            {fieldError("note")}
          </label>
        </div>
      )}
      {state.message && (
        <p
          className={`form-message ${state.ok ? "" : "error"}`}
          role={state.ok ? "status" : "alert"}
          tabIndex={-1}
        >
          {state.message}
        </p>
      )}
      <Button
        type="submit"
        // Editing repeats once per row, so only adding is the primary action.
        variant={item ? "outline" : "default"}
        disabled={pending}
      >
        {pending
          ? "Guardando…"
          : item
            ? "Guardar cambios"
            : "Agregar al catálogo"}
      </Button>
    </form>
  );
}
export function CatalogNotice() {
  const params = useSearchParams();
  const error = params.get("error");
  const where = (params.get("donde") ?? "").slice(0, 300);
  if (error)
    return (
      <p className="notice error" role="alert">
        {error === "uso"
          ? where
            ? `El recurso está en uso en ${where}. Cambiá primero sus vínculos en un borrador.`
            : "El recurso está en uso. Cambiá primero sus vínculos en un borrador."
          : error === "conflicto"
            ? "El recurso cambió. Recargá la página y reintentá."
            : error === "confirmar"
              ? "Confirmá la eliminación para continuar."
              : error === "datos"
                ? "Revisá los datos enviados."
                : error === "permiso"
                  ? "No tenés permiso para este cambio."
                  : error === "archivo"
                    ? "Elegí una imagen PNG/JPEG/WebP o PDF de hasta 5 MB."
                    : error === "subida"
                      ? "No se pudo subir el archivo privado."
                      : "No se pudo guardar el cambio."}
      </p>
    );
  return params.get("ok") ? (
    <p className="notice" role="status">
      Catálogo actualizado.
    </p>
  ) : null;
}
