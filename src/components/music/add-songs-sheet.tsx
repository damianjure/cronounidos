"use client";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  addSetlistSong,
  dropSetlistSong,
  searchSetlistSongs,
  type AddSongInput,
  type AddSongResult,
  type LibraryHit,
} from "@/app/(interno)/repertorio/[id]/actions";
import { Button } from "@/components/ui/button";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { Field } from "@/components/ui/field";
import { UnsavedFields } from "@/components/ui/unsaved-fields";
import { SONG_KEYS } from "@/lib/chords";
import { errorText } from "@/lib/music/errors";
import { MAX_LYRICS } from "@/lib/music/lyrics";
import { proposedBlock } from "@/lib/music/repertoire";

const TAGS = [
  ["music", "Música"],
  ["choir", "Coro"],
  ["both", "Coro y Música"],
] as const;
const tagText = Object.fromEntries(TAGS) as Record<
  LibraryHit["area_tag"],
  string
>;
/** Long enough not to ask on every letter, short enough to feel immediate. */
const SEARCH_MS = 300;
const EMPTY = { title: "", artist: "", key: "", lyrics: "" };
const UNCONFIRMED =
  "No pudimos confirmar el cambio. Revisá la conexión y la lista antes de reintentar.";

const addedText = (title: string, lyrics: string) =>
  `«${title}» agregada${
    {
      none: ", sin letra.",
      kept: ". Ya tenía letra: se conservó la que estaba.",
      saved: " con su letra.",
    }[lyrics] ?? "."
  }`;

/** A value that rarely changes: a line with «Cambiar»; the select, on demand. */
function Choice({
  label,
  line,
  value,
  options,
  error,
  onChange,
}: {
  label: string;
  line: string;
  value: string;
  options: readonly (readonly [string, string])[];
  error?: string | null;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(!value);
  const select = useRef<HTMLSelectElement>(null);
  if (!open)
    return (
      <p className="add-choice">
        <span>
          {line}: <strong>{options.find(([v]) => v === value)?.[1]}</strong>
        </span>
        <Button
          type="button"
          variant="text"
          aria-label={`Cambiar ${label.toLowerCase()}`}
          onClick={() => {
            setOpen(true);
            requestAnimationFrame(() => select.current?.focus());
          }}
        >
          Cambiar
        </Button>
      </p>
    );
  return (
    <Field id={id} label={label} error={error}>
      {(attrs) => (
        <select
          {...attrs}
          ref={select}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => value && setOpen(false)}
        >
          {!value && <option value="">Elegí la actividad</option>}
          {options.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/**
 * «+ Agregar canción» (plan «bajar toques», tanda 1): the sheet stays open, the
 * library is searched while typing and a tap adds. A song that is not there is
 * loaded in the same sheet, with its lyrics. What was typed lives here, so
 * going back or closing the sheet does not lose it.
 */
export function AddSongsSheet({
  meetingId,
  version,
  blocks,
  items,
}: {
  meetingId: string;
  version: number;
  blocks: { blockKey: string; name: string }[];
  items: { songId: string; blockKey: string }[];
}) {
  const sheet = useDetailStack<"search" | "new">(undefined, undefined, true);
  const formId = useId();
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<LibraryHit[] | "loading" | "failed">([]);
  const [asked, setAsked] = useState("");
  const [picked, setPicked] = useState("");
  const [needBlock, setNeedBlock] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  const [song, setSong] = useState(EMPTY);
  const [tag, setTag] = useState<LibraryHit["area_tag"]>("music");
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(
    null,
  );
  // A save can replace a programme-derived token with a smaller stored version.
  const [known, setKnown] = useState({ rendered: version, saved: version });
  const expectedVersion = known.rendered === version ? known.saved : version;
  if (known.rendered !== version)
    setKnown({ rendered: version, saved: version });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef("");
  const status = useRef<HTMLParagraphElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const blockKey = picked || proposedBlock(items, blocks);
  const inside = new Set(items.map((item) => item.songId));
  const text = query.trim();
  // Nothing written is not a search without results.
  const fresh = text !== "" && Array.isArray(found) && asked === text;

  const search = (value: string, wait = SEARCH_MS) => {
    clearTimeout(timer.current);
    latest.current = value;
    if (value.length < 2) return setFound([]);
    setFound("loading");
    timer.current = setTimeout(async () => {
      const hits = await searchSetlistSongs(value).catch(() => null);
      // An older answer must not replace what is written now.
      if (latest.current !== value) return;
      setAsked(value);
      setFound(hits ?? "failed");
    }, wait);
  };
  const say = (message: string, bad = false) => {
    setSaid({ text: message, bad });
    requestAnimationFrame(() => {
      // Still searching: the keyboard stays open and the next word replaces
      // this one.
      if (document.activeElement === searchField.current)
        searchField.current?.select();
      // The tapped button is gone: keep the focus inside the sheet.
      else status.current?.focus();
    });
  };
  const add = (
    title: string,
    rest: Partial<AddSongInput>,
    done?: (result: Extract<AddSongResult, { ok: true }>) => boolean,
  ) => {
    if (!blockKey) {
      setNeedBlock(true);
      return;
    }
    start(async () => {
      const result = await addSetlistSong({
        meetingId,
        blockKey,
        expectedVersion,
        ...rest,
      }).catch(() => null);
      if (!result) return say(UNCONFIRMED, true);
      if (!result.ok)
        return say(errorText[result.error] ?? errorText.datos, true);
      setKnown({ rendered: version, saved: result.version });
      setAdded((list) => [...list, result.songId]);
      if (done?.(result) === false) return;
      say(addedText(title, result.lyrics));
    });
  };
  const drop = (hit: LibraryHit) =>
    start(async () => {
      const result = await dropSetlistSong({
        meetingId,
        songId: hit.id,
        expectedVersion,
      }).catch(() => null);
      if (!result) return say(UNCONFIRMED, true);
      if (!result.ok)
        return say(errorText[result.error] ?? errorText.datos, true);
      setKnown({ rendered: version, saved: result.version });
      setAdded((list) => list.filter((id) => id !== hit.id));
      say(`«${hit.title}» quitada.`);
    });
  const load = () =>
    add(song.title.trim(), { ...song, tag }, (result) => {
      if (result.lyrics === "failed") {
        // Added without its lyrics: the text stays and the same button retries.
        say(
          "La canción se agregó, pero la letra no se guardó. Sigue acá: reintentá.",
          true,
        );
        return false;
      }
      setSong(EMPTY);
      setQuery("");
      search("");
      sheet.back();
      return true;
    });

  const count = added.filter((id) => inside.has(id)).length;
  const isNew = sheet.current === "new";
  const field = (name: keyof typeof EMPTY) => ({
    value: song[name],
    onChange: (event: { target: { value: string } }) =>
      setSong((value) => ({ ...value, [name]: event.target.value })),
  });
  const activity = (line: string) => (
    <Choice
      // Without an activity it asks for one; once there is one, it is a line.
      key={blockKey ? "chosen" : "asking"}
      label="Actividad"
      line={line}
      value={blockKey}
      options={blocks.map((b) => [b.blockKey, b.name] as const)}
      error={needBlock && !blockKey ? "Elegí la actividad." : null}
      onChange={(value) => {
        setPicked(value);
        setNeedBlock(false);
      }}
    />
  );
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => {
          setSaid(null);
          setAdded([]);
          sheet.openRoot("search");
        }}
      >
        + Agregar canción
      </Button>
      {sheet.current && (
        <DetailSheet
          title={isNew ? "Canción nueva" : "Agregar canciones"}
          frameKey={sheet.current}
          onBack={isNew ? sheet.back : undefined}
          onClose={() => sheet.close()}
          footer={
            isNew ? (
              <Button type="submit" form={formId} disabled={pending}>
                {pending ? "Guardando…" : "Cargar y agregar"}
              </Button>
            ) : (
              <Button type="button" onClick={() => sheet.close()}>
                {count
                  ? `Listo · ${count === 1 ? "1 agregada" : `${count} agregadas`}`
                  : "Listo"}
              </Button>
            )
          }
        >
          <div className="stack add-sheet">
            {said && (
              <p
                ref={status}
                tabIndex={-1}
                className={said.bad ? "notice" : "muted"}
                role={said.bad ? "alert" : "status"}
              >
                {said.text}
              </p>
            )}
            {isNew ? (
              <form
                id={formId}
                className="stack add-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!pending) load();
                }}
              >
                <UnsavedFields />
                <label className="field">
                  Título
                  <input required maxLength={200} {...field("title")} />
                </label>
                <label className="field">
                  Artista (opcional)
                  <input maxLength={200} {...field("artist")} />
                </label>
                <label className="field">
                  Tono (opcional)
                  <select {...field("key")}>
                    <option value="">Sin tono</option>
                    {SONG_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Letra (opcional)
                  <textarea
                    rows={6}
                    maxLength={MAX_LYRICS}
                    placeholder="Pegá la letra acá…"
                    {...field("lyrics")}
                  />
                </label>
                <Choice
                  label="Etiqueta"
                  line="Etiqueta"
                  value={tag}
                  options={TAGS}
                  onChange={(value) => setTag(value as typeof tag)}
                />
                {activity("Se agrega a")}
              </form>
            ) : (
              <>
                {activity("Se agregan a")}
                <label className="field">
                  Buscar por título
                  <input
                    ref={searchField}
                    type="search"
                    enterKeyHint="search"
                    maxLength={200}
                    value={query}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      search(event.target.value.trim());
                    }}
                  />
                </label>
                <div aria-live="polite">
                  {found === "loading" && <p className="muted">Buscando…</p>}
                  {fresh && !found.length && (
                    <p className="muted">No está en la biblioteca.</p>
                  )}
                </div>
                {found === "failed" && (
                  <div className="notice" role="alert">
                    <p>No se pudo buscar. Revisá la conexión y reintentá.</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => search(text, 0)}
                    >
                      Reintentar
                    </Button>
                  </div>
                )}
                {fresh && found.length > 0 && (
                  <ul className="add-results">
                    {found.map((hit) => (
                      <li key={hit.id}>
                        <span className="add-name">
                          <strong>{hit.title}</strong>
                          <small>
                            {hit.artist ?? "Sin artista"} ·{" "}
                            {tagText[hit.area_tag]}
                          </small>
                        </span>
                        {!inside.has(hit.id) ? (
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Agregar ${hit.title}`}
                            disabled={pending}
                            // The tap does not take the focus from the search.
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => add(hit.title, { songId: hit.id })}
                          >
                            Agregar
                          </Button>
                        ) : added.includes(hit.id) ? (
                          <>
                            <span className="st" data-tone="ok">
                              Agregada
                            </span>
                            <Button
                              type="button"
                              variant="text"
                              aria-label={`Quitar ${hit.title}`}
                              disabled={pending}
                              onClick={() => drop(hit)}
                            >
                              Quitar
                            </Button>
                          </>
                        ) : (
                          <span className="st">Ya está</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {text.length >= 2 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSong((value) => ({ ...value, title: text }));
                      setSaid(null);
                      sheet.push("new");
                    }}
                  >
                    + Cargar «{text}» nueva
                  </Button>
                )}
              </>
            )}
          </div>
        </DetailSheet>
      )}
    </>
  );
}
