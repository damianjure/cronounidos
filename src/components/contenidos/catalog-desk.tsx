"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  CalendarDays,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  ExternalLink,
  Megaphone,
  MessageSquare,
  Pencil,
  Presentation,
  Search,
} from "lucide-react";
import { useWide } from "@/components/meeting/meeting-desk";
import { appPath } from "@/lib/app-path";
import { normalizeDirectorySearch } from "@/lib/directory-presentation";

export type CatalogEntry = {
  id: string;
  title: string;
  sub: string;
  note: string | null;
  icon: string;
  used: string;
  image: string | null;
  /** What «Abrir» opens: an address outside, or a file of the app. */
  link: { href: string; external: boolean } | null;
  places: {
    meetingId: string;
    day: string;
    title: string;
    activity: string;
  }[];
  /** The same forms the phone unfolds under the row. */
  body: ReactNode;
};

const ICONS: Record<string, typeof FileText> = {
  series: CalendarDays,
  announcements: Megaphone,
  messages: MessageSquare,
  link: LinkIcon,
  image: ImageIcon,
  slide: Presentation,
  document: FileText,
};
const NEW = "nuevo";
// A save that redirects drops `item` from the address; this keeps the choice.
const lastPicked: Record<string, string> = {};

/**
 * One section of «Contenidos»: on a computer the list at the left and the
 * chosen item at the right. On a phone it draws its children and nothing else.
 */
export function CatalogDesk({
  kind,
  label,
  one,
  many,
  entries,
  add,
  help,
  children,
}: {
  kind: string;
  label: string;
  one: string;
  many: string;
  entries: CatalogEntry[];
  add: ReactNode;
  help: ReactNode;
  children: ReactNode;
}) {
  const wide = useWide();
  const params = useSearchParams();
  const asked = params?.get("tipo") === kind ? params.get("item") : null;
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  if (!wide) return children;

  const wanted = chosen ?? asked ?? lastPicked[kind];
  const open =
    wanted === NEW
      ? null
      : (entries.find((entry) => entry.id === wanted) ?? entries[0] ?? null);
  // Whatever was opened stays, hidden, as the phone's rows do: nothing typed
  // is lost by choosing another one.
  const current = open?.id ?? NEW;
  if (!seen.includes(current)) setSeen([...seen, current]);
  const pick = (id: string) => {
    lastPicked[kind] = id;
    setChosen(id);
    const url = new URL(location.href);
    url.searchParams.set("vista", "catalogo");
    url.searchParams.set("tipo", kind);
    url.searchParams.set("item", id);
    history.replaceState(null, "", url);
  };
  const needle = normalizeDirectorySearch(query);
  const shown = entries.filter((entry) =>
    normalizeDirectorySearch(entry.title).includes(needle),
  );
  const Name = one[0].toUpperCase() + one.slice(1);
  return (
    <section id={kind} aria-label={label}>
      <div className="work-desk library-desk" data-fill>
        <div className="work-pane" data-list>
          <div className="library-tools">
            <label className="library-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                aria-label={`Buscar en ${label}`}
                placeholder="Buscar"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="button button-primary"
              aria-current={open ? undefined : "true"}
              onClick={() => pick(NEW)}
            >
              + {Name}
            </button>
          </div>
          <ul className="library-rows">
            {shown.map((entry) => {
              const Icon = ICONS[entry.icon] ?? FileText;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    className="work-row"
                    aria-current={open?.id === entry.id ? "true" : undefined}
                    onClick={() => pick(entry.id)}
                  >
                    <Icon size={20} aria-hidden="true" />
                    <span>
                      <strong>{entry.title}</strong>
                      <small>{entry.used}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!entries.length && <p className="muted">Todavía no hay {many}.</p>}
          {entries.length > 0 && !shown.length && (
            <p className="muted">Nada coincide con la búsqueda.</p>
          )}
          {help}
        </div>
        <div className="work-pane library-detail">
          {seen.map((id) => {
            const entry = entries.find((item) => item.id === id);
            if (!entry && id !== NEW) return null;
            return (
              <div className="library-item" key={id} hidden={id !== current}>
                {entry ? (
                  <EntryDetail entry={entry} />
                ) : (
                  <>
                    <h2>Agregar {one}</h2>
                    {add}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function EntryDetail({ entry }: { entry: CatalogEntry }) {
  const [broken, setBroken] = useState(false);
  // Null until «Editar» is first used; closing then only hides the forms.
  const [editing, setEditing] = useState<boolean | null>(null);
  const opens = (
    <>
      <ExternalLink size={18} aria-hidden="true" />
      Abrir
    </>
  );
  return (
    <>
      <header className="library-detail-head library-actions-head">
        <div>
          <h2>{entry.title}</h2>
          <p className="muted">{entry.sub}</p>
        </div>
        <div className="library-actions">
          {entry.link &&
            (entry.link.external ? (
              <a
                className="button button-outline"
                href={entry.link.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {opens}
              </a>
            ) : (
              <Link
                className="button button-outline"
                href={entry.link.href}
                prefetch={false}
              >
                {opens}
              </Link>
            ))}
          <button
            type="button"
            className="button button-outline"
            aria-expanded={editing === true}
            onClick={() => setEditing(!editing)}
          >
            <Pencil size={18} aria-hidden="true" />
            Editar
          </button>
        </div>
      </header>
      <div className="library-detail-columns">
        {editing !== null && <div hidden={!editing}>{entry.body}</div>}
        <div>
          {entry.note && <p>{entry.note}</p>}
          {entry.image && !broken && (
            // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed address, not an asset to optimize
            <img
              className="library-preview"
              src={appPath(entry.image)}
              alt={`Vista previa de ${entry.title}`}
              onError={() => setBroken(true)}
            />
          )}
          <h3>Dónde se usa</h3>
          <p className="muted">{entry.used}</p>
          {entry.places.length > 0 && (
            <ul className="library-lines">
              {entry.places.map((place) => (
                <li key={`${place.meetingId} ${place.activity}`}>
                  <Link href={`/cronograma/${place.meetingId}`}>
                    <strong>{place.day}</strong>
                    <span>{place.title}</span>
                    <small>{place.activity}</small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
