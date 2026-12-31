"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Check, Clock, Pencil, Plus, X } from "lucide-react";
import { useActivityTone, useTeamTone } from "@/components/activity-capsule";
import { useDisplayMode } from "@/components/display-mode";
import { appPath } from "@/lib/app-path";
import { fullDateLabel } from "@/lib/date-label";
import { minutesLabel } from "@/lib/live/model";
import {
  deskMissing,
  hourMarks,
  ownRuns,
  type DeskBlock,
  type DeskMeeting,
  type DeskPost,
  type DeskPosts,
  type StripBlock,
} from "@/lib/meeting-desk";

type Panel = DeskMeeting | "failed" | "hidden" | null;
const Desk = createContext<{
  wide: boolean;
  picked: string | null;
  pick: (id: string) => void;
  strips: Record<string, StripBlock[]>;
}>({ wide: false, picked: null, pick: () => {}, strips: {} });

const WIDE = "(min-width: 1024px)";
function onWidth(change: () => void) {
  const query = matchMedia(WIDE);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/** The width from which the stylesheet draws the two columns. */
export function useWide() {
  const { mobile } = useDisplayMode();
  // Known on the first render of the browser: a sheet never opens as a dialog
  // to turn into a column right after.
  const wide = useSyncExternalStore(
    onWidth,
    () => matchMedia(WIDE).matches,
    () => false,
  );
  return wide && !mobile;
}

/**
 * «Reuniones» on a computer (owner, 30/12/2026): choose at the left, work at
 * the right. On a phone nothing here is asked for or drawn: the list is the
 * whole screen and each row opens its meeting.
 */
export function MeetingDesk({
  ids,
  children,
}: {
  ids: string[];
  children: ReactNode;
}) {
  const wide = useWide();
  // The address is the only memory of the choice, so coming back from a meeting
  // finds it: Next brings the earlier page back without asking the server.
  const chosen = useSearchParams().get("reunion");
  const [strips, setStrips] = useState<Record<string, StripBlock[]>>({});
  const [panels, setPanels] = useState<Record<string, Panel>>({});
  const [attempt, setAttempt] = useState(0);
  const loaded = useRef(new Set<string>());
  const picked =
    chosen && ids.includes(chosen) ? chosen : wide ? (ids[0] ?? null) : null;

  const pick = useCallback((id: string) => {
    const url = new URL(location.href);
    url.searchParams.set("reunion", id);
    history.replaceState(null, "", url);
  }, []);

  const list = ids.join(",");
  useEffect(() => {
    if (!wide || !list) return;
    const stop = new AbortController();
    fetch(appPath(`/api/reuniones/tiras?ids=${list}`), { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : {}))
      .then(setStrips)
      // Decoration: the list says everything without them.
      .catch(() => {});
    return () => stop.abort();
  }, [wide, list]);

  useEffect(() => {
    if (!wide || !picked || loaded.current.has(picked)) return;
    const stop = new AbortController();
    const keep = (panel: Panel) => {
      if (stop.signal.aborted) return;
      if (panel !== "failed") loaded.current.add(picked);
      setPanels((all) => ({ ...all, [picked]: panel }));
    };
    fetch(appPath(`/api/reuniones/${picked}`), { signal: stop.signal })
      .then(async (response) =>
        keep(
          response.ok
            ? await response.json()
            : response.status === 404
              ? "hidden"
              : "failed",
        ),
      )
      .catch(() => keep("failed"));
    return () => stop.abort();
  }, [wide, picked, attempt]);

  const panel = picked ? (panels[picked] ?? null) : null;
  return (
    <Desk.Provider value={{ wide, picked, pick, strips }}>
      <div className="desk" data-empty={ids.length ? undefined : ""}>
        <div className="desk-list">{children}</div>
        <section
          className="desk-panel"
          aria-label="Reunión elegida"
          aria-busy={panel === null}
          hidden={!ids.length}
        >
          {wide &&
            picked &&
            (panel === null ? (
              <div className="desk-loading" role="status">
                <span className="visually-hidden">Cargando la reunión</span>
              </div>
            ) : panel === "failed" ? (
              <div className="desk-note">
                <p>No se pudo cargar la reunión.</p>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => {
                    setPanels((all) => ({ ...all, [picked]: null }));
                    setAttempt(attempt + 1);
                  }}
                >
                  Reintentar
                </button>
              </div>
            ) : panel === "hidden" ? (
              <p className="desk-note">No podés ver esta reunión.</p>
            ) : (
              <DeskDetail key={picked} id={picked} meeting={panel} />
            ))}
        </section>
      </div>
    </Desk.Provider>
  );
}

/** The meeting's name in the list: on a computer it opens beside the list. */
export function DeskLink({ id, children }: { id: string; children: string }) {
  const { wide, picked, pick } = useContext(Desk);
  return (
    <Link
      href={`/cronograma/${id}/ver`}
      aria-current={wide && picked === id ? "true" : undefined}
      onClick={(event) => {
        // A new tab or window still opens the meeting's own page.
        if (!wide || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        pick(id);
      }}
    >
      {children}
    </Link>
  );
}

/** The programme of a listed meeting as a thin strip of its teams' colors. */
export function DeskStrip({ id }: { id: string }) {
  const { wide, strips } = useContext(Desk);
  return wide ? <StripBlocks blocks={strips[id]} /> : null;
}

export function StripBlocks({ blocks }: { blocks?: StripBlock[] }) {
  const tone = useActivityTone();
  return (
    <span className="desk-strip" aria-hidden="true">
      {blocks?.map((block, index) => (
        <i
          key={index}
          data-team={tone(block)}
          style={{ flexGrow: block.seconds }}
        />
      ))}
    </span>
  );
}

export function DeskBand({
  blocks,
  end,
  whole,
}: {
  blocks: DeskBlock[];
  end: string | null;
  whole: boolean;
}) {
  const tone = useActivityTone();
  return (
    <div className="desk-band-scroll">
      <ol
        className="desk-band"
        aria-label="Programa"
        style={{
          gridTemplateColumns: blocks
            .map((block) => `minmax(26px, ${block.seconds}fr)`)
            .join(" "),
        }}
      >
        {blocks.map((block, index) => (
          <li
            key={block.id}
            className="desk-block"
            data-team={tone(block)}
            title={`${block.start} · ${block.name} · ${minutesLabel(block.seconds)}`}
            style={{ gridColumn: index + 1 }}
          >
            <span className="visually-hidden">{block.start} </span>
            <strong>{block.name}</strong>
            <small>{minutesLabel(block.seconds)}</small>
            {block.mine && (
              <span className="visually-hidden">, participás vos</span>
            )}
          </li>
        ))}
        {ownRuns(blocks, whole).map(({ from, span }) => (
          <li
            key={`vos-${from}`}
            className="desk-own"
            aria-hidden="true"
            style={{ gridColumn: `${from + 1} / span ${span}` }}
          >
            <span>{whole ? "Vos, toda la reunión" : "Vos"}</span>
          </li>
        ))}
        {hourMarks(blocks).map((index) => (
          <li
            key={`hora-${index}`}
            className="desk-hour"
            aria-hidden="true"
            style={{ gridColumn: `${index + 1} / -1` }}
          >
            {blocks[index].start}
          </li>
        ))}
        {end && (
          <li
            className="desk-hour desk-hour-end"
            aria-hidden="true"
            style={{ gridColumn: "1 / -1" }}
          >
            {end}
          </li>
        )}
      </ol>
    </div>
  );
}

function PostChip({ post }: { post: DeskPost }) {
  const [tone, Icon, said] =
    post.status === "confirmed"
      ? (["ok", Check, "confirmado"] as const)
      : post.status === "unavailable"
        ? (["bad", X, "no puede"] as const)
        : post.status === null
          ? (["empty", Plus, "sin nadie"] as const)
          : (["warn", Clock, "sin responder"] as const);
  return (
    <li
      className="desk-post"
      data-tone={post.optional && tone === "empty" ? "optional" : tone}
      title={`${post.role}: ${post.person ? `${post.person}, ` : ""}${said}${post.optional ? " (opcional)" : ""}`}
    >
      <Icon size={14} aria-hidden="true" />
      {post.role}
      {post.person && <span className="desk-post-person">{post.person}</span>}
      <span className="visually-hidden">
        : {said}
        {post.optional && ", opcional"}
      </span>
    </li>
  );
}

function DeskTeams({ posts }: { posts: DeskPosts }) {
  const tone = useTeamTone();
  return (
    <section className="desk-section">
      <h3>
        Equipos{" "}
        {posts.total > 0 && (
          <small>
            {posts.confirmed} de {posts.total} puestos confirmados
          </small>
        )}
      </h3>
      {posts.teams.length === 0 ? (
        <p className="desk-row muted">Esta reunión no tiene puestos.</p>
      ) : (
        <ul className="desk-rows">
          {posts.teams.map((team) => (
            <li key={team.name} className="desk-row desk-team">
              <strong className="desk-team-name" data-team={tone(team.name)}>
                {team.name}
              </strong>
              <span className="desk-count">
                {team.total > 0 && `${team.confirmed} de ${team.total}`}
              </span>
              <ul className="desk-posts">
                {team.posts.map((post, index) => (
                  <PostChip key={index} post={post} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

function DeskPending({
  id,
  meeting,
  posts,
}: {
  id: string;
  meeting: DeskMeeting;
  posts: DeskPosts;
}) {
  const { vacant, cannot, waiting } = deskMissing(posts);
  const { overdue } = meeting;
  const people = `/cronograma/${id}/personas`;
  const rows = [
    posts.teams.length === 0 && {
      title: "Sin puestos",
      detail: "No se cuenta quién confirmó",
      action: "Ver personas",
      href: people,
    },
    vacant.count > 0 && {
      title: plural(vacant.count, "puesto sin nadie", "puestos sin nadie"),
      detail: vacant.roles.join(", "),
      action: "Asignar",
      href: people,
    },
    cannot.count > 0 && {
      title: plural(cannot.count, "persona no puede", "personas no pueden"),
      detail: cannot.people.join(", "),
      action: "Reemplazar",
      href: people,
    },
    waiting.count > 0 && {
      title: plural(
        waiting.count,
        "puesto sin responder",
        "puestos sin responder",
      ),
      detail: waiting.people.join(", "),
      action: "Ver personas",
      href: people,
    },
    overdue === null && {
      title: "Tareas sin leer",
      detail: "No se pudo saber si hay vencidas",
      action: "Ver tareas",
      href: `/mi-area?meeting=${id}`,
    },
    overdue !== null &&
      overdue.length > 0 && {
        title: plural(overdue.length, "tarea vencida", "tareas vencidas"),
        detail: overdue
          .map((task) =>
            task.team ? `${task.title} (${task.team})` : task.title,
          )
          .join(", "),
        action: "Ver tareas",
        href: `/mi-area?meeting=${id}`,
      },
    meeting.changes && {
      title: "Cambios sin publicar",
      detail: "El equipo todavía ve el programa anterior",
      action: "Ver cambios",
      href: `/cronograma/${id}`,
    },
    meeting.draft && {
      title: "Es un borrador",
      detail: "Falta publicarla",
      action: "Abrir editor",
      href: `/cronograma/${id}`,
    },
  ].filter((row) => row !== false);
  return (
    <section className="desk-section">
      <h3>Qué falta</h3>
      {rows.length === 0 ? (
        <p className="desk-row muted">Está todo listo.</p>
      ) : (
        <ul className="desk-rows">
          {rows.map((row) => (
            <li key={row.title} className="desk-row desk-task">
              <span>
                <strong>{row.title}</strong>
                <small>{row.detail}</small>
              </span>
              <Link className="button button-outline" href={row.href}>
                {row.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** For whoever serves: who is in charge of each activity, theirs marked. */
function DeskProgram({ blocks }: { blocks: DeskBlock[] }) {
  return (
    <section className="desk-section">
      <h3>Programa</h3>
      <ul className="desk-rows">
        {blocks.map((block) => (
          <li key={block.id} className="desk-row desk-activity">
            <time>{block.start}</time>
            <strong>{block.name}</strong>
            <span className="muted">{block.people.join(", ")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DeskOwn({ blocks, whole }: { blocks: DeskBlock[]; whole: boolean }) {
  const mine = blocks.filter((block) => block.mine);
  return (
    <section className="desk-section">
      <h3>Tu parte</h3>
      {whole && <p className="desk-row">Tu puesto es de toda la reunión.</p>}
      {!whole && mine.length === 0 && (
        <p className="desk-row muted">
          No tenés actividades asignadas en esta reunión.
        </p>
      )}
      <ul className="desk-rows">
        {mine.map((block) => (
          <li key={block.id} className="desk-row desk-part">
            <strong>{block.name}</strong>
            <small>
              {block.start} · {minutesLabel(block.seconds)}
            </small>
            {block.songs.length > 0 && (
              <small>{block.songs.map((song) => song.title).join(", ")}</small>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DeskDetail({
  id,
  meeting,
}: {
  id: string;
  meeting: DeskMeeting;
}) {
  const { blocks, posts } = meeting;
  const day = fullDateLabel(`${meeting.date}T12:00:00Z`, "UTC");
  return (
    <>
      <header className="desk-ink">
        <div className="desk-ink-head">
          <div>
            <h2>{meeting.title}</h2>
            <p>
              {day}
              {blocks[0] &&
                ` · ${blocks[0].start}${meeting.end ? ` a ${meeting.end}` : ""}`}
            </p>
          </div>
          <div className="desk-ink-actions">
            {meeting.canEdit && (
              <Link
                className="button button-primary"
                href={`/cronograma/${id}`}
              >
                <Pencil size={18} aria-hidden="true" />
                Abrir editor
              </Link>
            )}
            <Link
              className={`button ${meeting.canEdit ? "button-outline" : "button-primary"}`}
              href={`/cronograma/${id}/ver`}
            >
              Ver reunión
            </Link>
          </div>
        </div>
        {blocks.length > 0 ? (
          <DeskBand blocks={blocks} end={meeting.end} whole={meeting.whole} />
        ) : (
          <p>Todavía no tiene actividades.</p>
        )}
      </header>
      <div className="desk-columns">
        {posts === null ? (
          <>
            {blocks.length > 0 && <DeskProgram blocks={blocks} />}
            <DeskOwn blocks={blocks} whole={meeting.whole} />
          </>
        ) : posts === "failed" ? (
          <p className="desk-row">No se pudieron leer los puestos.</p>
        ) : (
          <>
            <DeskTeams posts={posts} />
            <DeskPending id={id} meeting={meeting} posts={posts} />
          </>
        )}
      </div>
    </>
  );
}
